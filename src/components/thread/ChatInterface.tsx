'use client'

import { Bubble, PendingBubble, TaskSearchBubble } from '@/components/thread/ChatBubble'
import TaskMessageCard from '@/components/thread/task-card/TaskMessageCard'
import TaskRunMessage from '@/components/thread/task-run/TaskRunMessage'
import { apiFetch } from '@/lib/api/api'
import { TaskRunEventPayload, ThreadEvent } from '@/lib/chat/types'
import { startRun } from '@/lib/task/runApi'
import { TaskRunStatus } from '@/lib/task/runTypes'
import { validateTask, type TaskValidationResult } from '@/lib/task/validate'
import { Thread } from '@/lib/thread/types'
import { useRunStore } from '@/store/run.store'
import { TaskRunMeta, useTaskCardStore } from '@/store/taskCard.store'
import { useThreadStore } from '@/store/thread.store'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Chatbar from './chatbar/Chatbar'
import styles from './ChatInterface.module.css'
import { useAssistantStream } from './hooks/useAssistantStream'
import { useAutoTitle } from './hooks/useAutoTitle'
import { useTaskEvents } from './hooks/useTaskEvents'
import { buildModelMessages, messageEvents } from './utils'

type GetEventsResponse = {
  threadId: string
  events: ThreadEvent[]
}

const FINAL_RUN_STATUSES: TaskRunStatus[] = ['failed', 'succeeded', 'canceled']

const ChatInterface = () => {
  // thread id slug
  const params = useParams<{ slug: string }>()
  const threadId = useMemo(() => params?.slug ?? '', [params])
  const router = useRouter()

  const [events, setEvents] = useState<ThreadEvent[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const runs = useRunStore(s => s.runs)
  const upsertRun = useRunStore(s => s.upsertRun)
  const thread = useThreadStore(s => (threadId ? s.threads[threadId] : undefined))
  const upsertThread = useThreadStore(s => s.upsertThread)
  const taskCardRunsByMessageId = useTaskCardStore(s => s.taskCardRunsByMessageId)
  const expandedRunIdByMessageId = useTaskCardStore(s => s.expandedRunIdByMessageId)
  const setRunsForMessage = useTaskCardStore(s => s.setRunsForMessage)
  const addRunToMessage = useTaskCardStore(s => s.addRunToMessage)
  const setExpandedRunId = useTaskCardStore(s => s.setExpandedRunId)
  const [pendingRuns, setPendingRuns] = useState<Record<string, boolean>>({})
  const [runErrors, setRunErrors] = useState<Record<string, string>>({})
  const [taskPreflight, setTaskPreflight] = useState<Record<string, TaskValidationResult | null>>({})

  // for auto-scroll to bottom of chat
  const bottomRef = useRef<HTMLDivElement | null>(null)

  // TODO: remove prevent double-auto-generation on initial load / rerenders
  const autoRanRef = useRef(false)

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [])

  const addEvent = useCallback((event: ThreadEvent) => {
    setEvents(prev => [...prev, event])
  }, [])

  const parseRunPayload = useCallback((e: ThreadEvent): TaskRunEventPayload | null => {
    if (e.type !== 'task_run') return null
    let payload: any = null
    if (typeof e.payload === 'string') {
      try {
        payload = JSON.parse(e.payload)
      } catch {
        payload = null
      }
    } else {
      payload = e.payload ?? null
    }
    if (!payload) return null
    const runId = payload.runId ? String(payload.runId) : undefined
    if (!runId) return null
    return {
      runId,
      taskId: payload.taskId ? String(payload.taskId) : undefined,
      taskTitle: payload.taskTitle,
      nodeCount: payload.nodeCount,
      status: payload.status ?? payload.runStatus,
      startedAt: payload.startedAt ?? payload.runStartedAt,
      finishedAt: payload.finishedAt ?? payload.runFinishedAt,
      resultPreview: payload.resultPreview,
      failedNodeId: payload.failedNodeId,
      failedNodeIndex: payload.failedNodeIndex,
      sourceEventId: payload.sourceEventId ? String(payload.sourceEventId) : undefined
    }
  }, [])

  const displayEvents = useMemo(() => events, [events])
  const threadMessages = useMemo(() => messageEvents(events), [events])
  const runOrderByEventId = useMemo(() => {
    const counts: Record<string, number> = {}
    const map: Record<string, number> = {}
    events
      .filter(e => e.type === 'task_run')
      .sort((a, b) => a.seq - b.seq)
      .forEach(e => {
        const payload = parseRunPayload(e)
        const key = payload?.taskId ?? 'unknown'
        counts[key] = (counts[key] ?? 0) + 1
        map[e.id] = counts[key]
      })
    return map
  }, [events, parseRunPayload])
  const cardRuns = useMemo(() => taskCardRunsByMessageId[threadId] ?? {}, [taskCardRunsByMessageId, threadId])
  const expandedRunByMessage = useMemo(() => expandedRunIdByMessageId[threadId] ?? {}, [expandedRunIdByMessageId, threadId])
  const runIdsInCards = useMemo(() => {
    const ids = new Set<string>()
    Object.values(cardRuns).forEach(list => list.forEach(r => ids.add(r.runId)))
    return ids
  }, [cardRuns])
  const runsInFlightByMessageId = useMemo(() => {
    const map: Record<string, boolean> = {}
    Object.entries(cardRuns).forEach(([messageId, list]) => {
      map[messageId] = list.some(run => {
        const status = runs[run.runId]?.run.status ?? run.status ?? 'queued'
        return !FINAL_RUN_STATUSES.includes(status)
      })
    })
    return map
  }, [cardRuns, runs])

  const {
    taskQuery,
    setTaskQuery,
    filteredTasks,
    taskStatus,
    taskDetails,
    latestTaskSelection,
    lastUserMessageSeq,
    ensureTasksLoaded,
    createTaskEvent,
    handleTaskSelect,
    loadTaskDetail,
    parseTaskSelectionPayload,
    isTaskSelection
  } = useTaskEvents({ threadId, displayEvents, onAddEvent: addEvent, scrollToBottom })
  useAutoTitle({ threadId, events: threadMessages })

  const taskValidationById = useMemo(() => {
    const map: Record<string, TaskValidationResult> = {}
    Object.entries(taskDetails).forEach(([taskId, detail]) => {
      map[taskId] = validateTask(detail?.nodes as any ?? [], detail?.edges as any ?? [])
    })
    return map
  }, [taskDetails])

  const validationMessage = useCallback((validation?: TaskValidationResult) => {
    if (!validation || validation.errors.length === 0) return ''
    return validation.errors.map((e) => e.message).join(' · ') || 'Fix validation errors to run this task'
  }, [])

  const mergeRunLists = useCallback((existing: TaskRunMeta[], incoming: TaskRunMeta[]) => {
    const map = new Map<string, TaskRunMeta>()
    existing.forEach(r => map.set(r.runId, r))
    incoming.forEach(r => {
      const prev = map.get(r.runId)
      if (prev) {
        map.set(r.runId, { ...prev, ...r, runNumber: prev.runNumber ?? r.runNumber })
      } else {
        map.set(r.runId, r)
      }
    })
    return Array.from(map.values()).sort((a, b) => (b.runNumber ?? 0) - (a.runNumber ?? 0))
  }, [])

  const {
    pendingAssistant,
    setPendingAssistant,
    beginPendingAssistant,
    streamAssistant,
    stopLLMStream
  } = useAssistantStream({
    threadId,
    onAssistantCreated: addEvent,
    scrollToBottom
  })

  const beginTaskRun = useCallback(
    async ({
      taskId,
      taskTitle,
      sourceEventId,
      messageId
    }: { taskId: string; taskTitle: string; sourceEventId?: string; messageId?: string }) => {
      if (!threadId || !taskId) return
      const key = messageId ?? `${taskId}:${sourceEventId ?? 'na'}`
      if (pendingRuns[key]) return

      const fetchDetail = async () => {
        let detail = taskDetails[taskId]
        if (!detail || detail.status === 'loading') {
          const res = await loadTaskDetail(taskId)
          if (res) detail = { nodes: res.nodes, edges: res.edges, status: res.status }
        }
        return detail
      }

      const detail = await fetchDetail()
      const nodes = detail?.nodes as any ?? []
      const edges = detail?.edges as any ?? []
      const validation = validateTask(nodes, edges)

      setTaskPreflight(prev => ({ ...prev, [taskId]: validation.errors.length > 0 ? validation : null }))

      if (validation.errors.length > 0) {
        const message = validationMessage(validation) || 'Fix validation errors to run this task'
        setRunErrors(prev => ({ ...prev, [key]: message }))
        return
      }
      setRunErrors(prev => ({ ...prev, [key]: '' }))

      setPendingRuns(prev => ({ ...prev, [key]: true }))
      try {
        const res = await startRun(taskId, threadId)
        upsertRun(res.run, res.nodeRuns)
        if (messageId) {
          const existingRuns = cardRuns[messageId] ?? []
          const meta: TaskRunMeta = {
            runId: res.run.id,
            runNumber: existingRuns.length + 1,
            taskId,
            status: res.run.status,
            nodeCount: taskDetails[taskId]?.nodes?.length ?? res.nodeRuns?.length ?? undefined,
            startedAt: res.run.startedAt ?? res.run.createdAt,
            finishedAt: res.run.finishedAt,
            sourceEventId
          }
          addRunToMessage(threadId, messageId, meta)
          setExpandedRunId(threadId, messageId, res.run.id)
        }
        const payload: TaskRunEventPayload = {
          runId: res.run.id,
          taskId,
          taskTitle,
          nodeCount: taskDetails[taskId]?.nodes?.length ?? res.nodeRuns?.length ?? undefined,
          status: res.run.status,
          runStatus: res.run.status,
          startedAt: res.run.startedAt ?? res.run.createdAt,
          runStartedAt: res.run.startedAt ?? res.run.createdAt,
          runFinishedAt: res.run.finishedAt,
          sourceEventId
        }

        const createdRunEvent = await apiFetch<ThreadEvent>(`/thread/${threadId}/event`, {
          method: 'POST',
          body: JSON.stringify({
            type: 'task_run',
            role: 'system',
            content: '',
            payload
          })
        })

        addEvent(createdRunEvent)
        scrollToBottom()
      } catch (err: any) {
        setRunErrors(prev => ({ ...prev, [key]: err?.message ?? 'Failed to start run' }))
      } finally {
        setPendingRuns(prev => ({ ...prev, [key]: false }))
        setTaskPreflight(prev => ({ ...prev, [taskId]: null }))
      }
    },
    [
      threadId,
      pendingRuns,
      taskDetails,
      addEvent,
      scrollToBottom,
      upsertRun,
      validationMessage,
      loadTaskDetail,
      cardRuns,
      addRunToMessage,
      setExpandedRunId
    ]
  )

  // load thread events for current thread
  useEffect(() => {
    if (!threadId) return
    autoRanRef.current = false

    const load = async () => {
      setStatus('loading')
      try {
        const res = await apiFetch<GetEventsResponse>(`/thread/${threadId}/event`, { method: 'GET' })
        const loaded = Array.isArray(res.events) ? res.events : []

        setEvents(loaded)
        setPendingAssistant(null)
        setStatus('idle')
        scrollToBottom()
      } catch {
        setStatus('error')
      }
    }

    load()
    return () => stopLLMStream()
  }, [threadId])

  // hydrate thread metadata for the active thread (used for auto-title + header)
  useEffect(() => {
    if (!threadId) return
    if (thread) return

    let cancelled = false
    ;(async () => {
      try {
        const res = await apiFetch<{ thread: Thread }>(`/thread/${threadId}`, { method: 'GET' })
        if (!cancelled && res?.thread) {
          upsertThread(res.thread)
        }
      } catch {
        // ignore
      }
    })()

    return () => {
      cancelled = true
    }
  }, [threadId, thread, upsertThread])

  // Kick off the initial assistant response (and show the pending bubble) once the first user
  // message is loaded from the API.
  useEffect(() => {
    if (!threadId) return
    if (autoRanRef.current) return
    if (status !== 'idle') return

    const msgEvents = threadMessages
    const hasAssistant = msgEvents.some(e => e.role === 'assistant')
    const userCount = msgEvents.filter(e => (e.role ?? 'user') === 'user').length
    const shouldAutoGenerate = !hasAssistant && userCount === 1

    if (!shouldAutoGenerate) return

    autoRanRef.current = true
    beginPendingAssistant()

    const modelMessages = buildModelMessages(events)
    void (async () => {
      try {
        await streamAssistant(modelMessages)
      } catch (err: any) {
        setPendingAssistant({
          tempId: `tmp_${Date.now()}`,
          role: 'assistant',
          content: err?.message ?? 'Failed to start assistant.',
          status: 'error'
        })
      }
    })()
  }, [events, status, threadId])

  // Fold any run events into their matching task selection card.
  useEffect(() => {
    if (!threadId) return
    const selectionEvents = events.filter(e => {
      const payload = parseTaskSelectionPayload(e)
      return !!payload && payload.kind === 'task-selection'
    })
    const selectionById = new Map<string, ThreadEvent>()
    const selectionByTask: Record<string, ThreadEvent[]> = {}
    selectionEvents.forEach(ev => {
      selectionById.set(ev.id, ev)
      const payload = parseTaskSelectionPayload(ev)
      if (payload?.taskId) {
        selectionByTask[payload.taskId] = [...(selectionByTask[payload.taskId] ?? []), ev]
      }
    })

    const nextRuns: Record<string, TaskRunMeta[]> = {}
    const counts: Record<string, number> = {}

    events.forEach(ev => {
      if (ev.type !== 'task_run') return
      const payload = parseRunPayload(ev)
      if (!payload?.runId) return
      const selectionId = (() => {
        if (payload.sourceEventId && selectionById.has(payload.sourceEventId)) return payload.sourceEventId
        if (payload.taskId && selectionByTask[payload.taskId]) {
          const earlier = selectionByTask[payload.taskId].filter(sel => sel.seq <= ev.seq).sort((a, b) => b.seq - a.seq)
          if (earlier.length > 0) return earlier[0].id
        }
        return null
      })()
      if (!selectionId) return
      const existing = cardRuns[selectionId] ?? []
      const baseCount = Math.max(existing.length, counts[selectionId] ?? 0)
      const runNumber = existing.find(r => r.runId === payload.runId)?.runNumber ?? baseCount + 1
      counts[selectionId] = runNumber
      const meta: TaskRunMeta = {
        runId: payload.runId,
        runNumber,
        taskId: payload.taskId,
        status: payload.status ?? payload.runStatus,
        nodeCount: payload.nodeCount,
        startedAt: payload.startedAt ?? payload.runStartedAt ?? ev.createdAt,
        finishedAt: payload.finishedAt ?? payload.runFinishedAt,
        resultPreview: payload.resultPreview,
        failedNodeId: payload.failedNodeId,
        failedNodeIndex: payload.failedNodeIndex,
        sourceEventId: payload.sourceEventId
      }
      nextRuns[selectionId] = mergeRunLists(nextRuns[selectionId] ?? existing, [meta])
      if (!runs[payload.runId]) {
        upsertRun(
          {
            id: payload.runId,
            taskId: payload.taskId ?? '',
            threadId: ev.threadId,
            status: payload.status ?? payload.runStatus ?? 'queued',
            createdAt: payload.startedAt ?? ev.createdAt,
            startedAt: payload.startedAt ?? payload.runStartedAt,
            finishedAt: payload.finishedAt ?? payload.runFinishedAt
          },
          []
        )
      }
    })

    Object.entries(nextRuns).forEach(([messageId, runList]) => {
      const existing = cardRuns[messageId] ?? []
      const unchanged =
        existing.length === runList.length &&
        existing.every((r, idx) => r.runId === runList[idx]?.runId && r.runNumber === runList[idx]?.runNumber)
      if (unchanged) return
      setRunsForMessage(threadId, messageId, runList)
    })
  }, [events, threadId, parseRunPayload, parseTaskSelectionPayload, cardRuns, mergeRunLists, runs, upsertRun, setRunsForMessage])

  const sendMessage = async (text: string) => {
    if (!threadId) return
    const content = text.trim()
    if (!content) return

    try {
      const createdUser = await apiFetch<ThreadEvent>(`/thread/${threadId}/event`, {
        method: 'POST',
        body: JSON.stringify({ content })
      })

      // Remove any pending task search bubbles when a user sends a message before selection.
      setEvents(prev => [
        ...prev.filter(e => !(e.type === 'task' && !isTaskSelection(e))),
        createdUser
      ])
      scrollToBottom()

      // show pending instantly (same UX as initial auto-run)
      beginPendingAssistant()

      const modelMessages = buildModelMessages([...events, createdUser])
      await streamAssistant(modelMessages)
    } catch (err: any) {
      setPendingAssistant({
        tempId: `tmp_${Date.now()}`,
        role: 'assistant',
        content: err?.message ?? 'Failed to send message.',
        status: 'error'
      })
    }
  }

  return (
    <>
      <div className={styles.gutter}></div>
      <div className={styles.chatWrapper}>
        <div className={styles.chatContainer}>
          <div className={styles.fadeBefore} />
          {status === 'loading' && <div>Loading…</div>}
          {status === 'error' && <div>Failed to load messages.</div>}

          {events.map(e => {
            if (e.type === 'task_run') {
              const payload = parseRunPayload(e)
              if (payload?.runId && runIdsInCards.has(payload.runId)) return null
              const detail = payload?.taskId ? taskDetails[payload.taskId] : undefined
              const validation = payload?.taskId ? taskValidationById[payload.taskId] : undefined
              const runDisabledReason =
                detail?.status === 'idle' && validation && validation.errors.length > 0
                  ? validationMessage(validation) || 'Fix validation errors to run this task'
                  : ''
              return (
                <TaskRunMessage
                  key={e.id}
                  event={e}
                  runOrder={runOrderByEventId[e.id]}
                  nodes={detail?.nodes}
                  taskStatus={detail?.status}
                  onEnsureTaskLoaded={payload?.taskId ? loadTaskDetail : undefined}
                  runDisabledReason={runDisabledReason || undefined}
                  onRunAgain={
                    payload?.taskId
                      ? (taskId, title, sourceEventId) =>
                          beginTaskRun({
                            taskId,
                            taskTitle: title,
                            sourceEventId: sourceEventId ?? payload?.sourceEventId ?? e.id
                          })
                      : undefined
                  }
                />
              )
            }

            if (e.type === 'task') {
              const payload = parseTaskSelectionPayload(e)

              if (payload?.kind === 'task-selection') {
                const detail = payload.taskId ? taskDetails[payload.taskId] : undefined
                const validation = payload?.taskId ? taskValidationById[payload.taskId] : undefined
                const preflightResult = payload?.taskId ? taskPreflight[payload.taskId] : null
                const selectionKey = payload.taskId ? `${payload.taskId}:${e.id}` : e.id
                const pending = pendingRuns[selectionKey]
                const error = runErrors[selectionKey]
                const messageRuns = cardRuns[e.id] ?? []
                const expandedRunId = expandedRunByMessage[e.id] ?? null
                const hasValidationErrors = !!validation && validation.errors.length > 0
                const isRunning = runsInFlightByMessageId[e.id]
                const runDisabled = hasValidationErrors || isRunning
                const runLabel = isRunning ? 'Running' : messageRuns.length > 0 ? 'Run again' : 'Run'
                const runPending = pending

                return (
                  <TaskMessageCard
                    key={e.id}
                    event={e}
                    taskId={payload.taskId}
                    taskTitle={payload.taskTitle ?? ''}
                    nodes={detail?.nodes}
                    nodeCount={detail?.nodes?.length}
                    runs={messageRuns}
                    expandedRunId={expandedRunId}
                    onExpandRun={runId => setExpandedRunId(threadId, e.id, runId)}
                    onEnsureTaskLoaded={payload.taskId ? loadTaskDetail : undefined}
                    onRunTask={
                      payload.taskId
                        ? () =>
                            beginTaskRun({
                              taskId: payload.taskId!,
                              taskTitle: payload.taskTitle ?? '',
                              sourceEventId: e.id,
                              messageId: e.id
                            })
                        : undefined
                    }
                    runDisabled={runDisabled}
                    runLabel={runLabel}
                    runPending={runPending}
                    runError={error}
                    validationResult={preflightResult ?? validation ?? null}
                    onOpenTask={
                      payload.taskId
                        ? () => router.push(`/task/${payload.taskId}`)
                        : undefined
                    }
                    onFocusNode={
                      payload.taskId
                        ? (nodeId) =>
                            router.push(`/task/${payload.taskId}?focusNode=${encodeURIComponent(nodeId)}`)
                        : undefined
                    }
                  />
                )
              }

              // Hide search bubbles superseded by a later selection.
              if (latestTaskSelection && e.seq < latestTaskSelection.seq) {
                return null
              }

              // Hide if a user message occurred after this search and before any selection.
              if (lastUserMessageSeq && lastUserMessageSeq > e.seq && (!latestTaskSelection || lastUserMessageSeq < latestTaskSelection.seq)) {
                return null
              }

              return (
                <TaskSearchBubble
                  key={e.id}
                  query={taskQuery}
                  tasks={filteredTasks}
                  loading={taskStatus === 'loading'}
                  error={taskStatus === 'error'}
                  onQueryChange={setTaskQuery}
                  onSelect={handleTaskSelect}
                />
              )
            }

            if (e.type === 'message' && e.content) {
              return <Bubble key={e.id} e={e} />
            }

            return null
          })}

          {pendingAssistant && <PendingBubble p={pendingAssistant} />}
          <div ref={bottomRef} />
        </div>
        <div className={styles.fadeAfter} />
        <Chatbar
          onSubmit={sendMessage}
          onTaskClick={() => {
            void ensureTasksLoaded()
            void createTaskEvent()
          }}
        />
        <div className={styles.checkInfoToast}>
          AI is prone to errors. This is something we're working on. Verify important information.
        </div>
      </div>
      <div className={styles.gutter}></div>
    </>
  )
}

export default ChatInterface
