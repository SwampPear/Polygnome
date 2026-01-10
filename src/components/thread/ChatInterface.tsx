'use client'

import { Bubble, PendingBubble, RoutineSearchBubble } from '@/components/thread/ChatBubble'
import RoutineMessageCard from '@/components/thread/routine-card/RoutineMessageCard'
import RoutineRunTranscript from '@/components/thread/routine-run/RoutineRunTranscript'
import { apiFetch } from '@/lib/api/api'
import { RoutineRunEventPayload, ThreadEvent } from '@/lib/chat/types'
import { startRun } from '@/lib/routine/runApi'
import { RoutineRunStatus } from '@/lib/routine/runTypes'
import { validateRoutine, type RoutineValidationResult } from '@/lib/routine/validate'
import { buildExecutionContext } from '@/lib/thread/executionContext'
import { Thread } from '@/lib/thread/types'
import { useRunStore } from '@/store/run.store'
import { RoutineRunMeta, useRoutineCardStore } from '@/store/routineCard.store'
import { useThreadStore } from '@/store/thread.store'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Chatbar from './chatbar/Chatbar'
import styles from './ChatInterface.module.css'
import { useAssistantStream } from './hooks/useAssistantStream'
import { useAutoTitle } from './hooks/useAutoTitle'
import { useRoutineEvents } from './hooks/useRoutineEvents'
import { messageEvents } from './utils'

type GetEventsResponse = {
  threadId: string
  events: ThreadEvent[]
}

const FINAL_RUN_STATUSES: RoutineRunStatus[] = ['failed', 'succeeded', 'canceled']

const normalizeEventCodeOutputs = (event: ThreadEvent) => {
  if(event.type !== "message") return event
  if(event.codeOutputs && event.codeOutputs.length > 0) return event

  const legacyOutput = typeof event.codeOutput === "string" ? event.codeOutput : ""
  const metaOutput =
    event.meta && typeof event.meta === "object" && "codeOutput" in event.meta
      ? String((event.meta as Record<string, any>).codeOutput ?? "")
      : ""
  const output = legacyOutput || metaOutput

  if(!output) return event

  // Normalize legacy codeOutput fields into codeOutputs once on ingest.
  return {
    ...event,
    codeOutputs: [
      {
        id: `${event.id}_output_0`,
        text: output,
        lang: "text",
        createdAt: event.createdAt
      }
    ]
  }
}

const ChatInterface = () => {
  // thread id slug
  const params = useParams<{ slug: string }>()
  const threadId = useMemo(() => params?.slug ?? '', [params])
  const router = useRouter()

  const [events, setEvents] = useState<ThreadEvent[]>([])
  const eventsRef = useRef<ThreadEvent[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const runs = useRunStore(s => s.runs)
  const upsertRun = useRunStore(s => s.upsertRun)
  const thread = useThreadStore(s => (threadId ? s.threads[threadId] : undefined))
  const upsertThread = useThreadStore(s => s.upsertThread)
  const routineCardRunsByMessageId = useRoutineCardStore(s => s.routineCardRunsByMessageId)
  const setRunsForMessage = useRoutineCardStore(s => s.setRunsForMessage)
  const addRunToMessage = useRoutineCardStore(s => s.addRunToMessage)
  const setExpandedRunId = useRoutineCardStore(s => s.setExpandedRunId)
  const [pendingRuns, setPendingRuns] = useState<Record<string, boolean>>({})
  const [runErrors, setRunErrors] = useState<Record<string, string>>({})
  const [routinePreflight, setRoutinePreflight] = useState<Record<string, RoutineValidationResult | null>>({})

  // for auto-scroll to bottom of chat
  const bottomRef = useRef<HTMLDivElement | null>(null)

  // TODO: remove prevent double-auto-generation on initial load / rerenders
  const autoRanRef = useRef(false)

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [])

  const addEvent = useCallback((event: ThreadEvent) => {
    setEvents(prev => {
      const next = [...prev, normalizeEventCodeOutputs(event)]
      eventsRef.current = next
      return next
    })
  }, [])

  const parseRunPayload = useCallback((e: ThreadEvent): RoutineRunEventPayload | null => {
    if (e.type !== 'routine_run' && e.type !== 'task_run') return null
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
      routineId: payload.routineId ? String(payload.routineId) : payload.taskId ? String(payload.taskId) : undefined,
      routineTitle: payload.routineTitle ?? payload.taskTitle,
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
  const cardRuns = useMemo(
    () => routineCardRunsByMessageId[threadId] ?? {},
    [routineCardRunsByMessageId, threadId]
  )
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
    routineQuery,
    setRoutineQuery,
    filteredRoutines,
    routineStatus,
    routineDetails,
    latestRoutineSelection,
    lastUserMessageSeq,
    ensureRoutinesLoaded,
    createRoutineEvent,
    handleRoutineSelect,
    loadRoutineDetail,
    parseRoutineSelectionPayload,
    isRoutineSelection
  } = useRoutineEvents({ threadId, displayEvents, onAddEvent: addEvent, scrollToBottom })
  useAutoTitle({ threadId, events: threadMessages })

  const routineValidationById = useMemo(() => {
    const map: Record<string, RoutineValidationResult> = {}
    Object.entries(routineDetails).forEach(([routineId, detail]) => {
      map[routineId] = validateRoutine(detail?.nodes as any ?? [], detail?.edges as any ?? [])
    })
    return map
  }, [routineDetails])

  const validationMessage = useCallback((validation?: RoutineValidationResult) => {
    if (!validation || validation.errors.length === 0) return ''
    return validation.errors.map((e) => e.message).join(' · ') || 'Fix validation errors to run this routine'
  }, [])

  const isRoutineSearchOpen = useMemo(
    () => events.some(ev => (ev.type === 'routine' || ev.type === 'task') && !isRoutineSelection(ev)),
    [events, isRoutineSelection]
  )
  const selectedRoutineId = useMemo(
    () => latestRoutineSelection?.routineId ?? null,
    [latestRoutineSelection]
  )

  const dismissRoutineSearch = useCallback(() => {
    setEvents(prev => prev.filter(ev => !((ev.type === 'routine' || ev.type === 'task') && !isRoutineSelection(ev))))
    setRoutineQuery('')
  }, [isRoutineSelection, setRoutineQuery])

  const mergeRunLists = useCallback((existing: RoutineRunMeta[], incoming: RoutineRunMeta[]) => {
    // Single-run rule: keep the first known run and ignore later ones.
    if (existing.length > 0) return existing
    if (incoming.length > 0) return [incoming[0]]
    return []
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

  const buildContextMessages = useCallback(
    (eventsForContext: ThreadEvent[]) => {
      const runStore = useRunStore.getState()
      return buildExecutionContext({
        events: eventsForContext,
        runsById: runStore.runs,
        threadId
      }).map(msg => ({ role: msg.role, content: msg.content }))
    },
    [threadId]
  )

  const beginRoutineRun = useCallback(
    async ({
      routineId,
      routineTitle,
      sourceEventId,
      messageId
    }: { routineId: string; routineTitle: string; sourceEventId?: string; messageId?: string }) => {
      if (!threadId || !routineId) return
      if (messageId && (cardRuns[messageId]?.length ?? 0) > 0) return
      const key = messageId ?? `${routineId}:${sourceEventId ?? 'na'}`
      if (pendingRuns[key]) return

      const fetchDetail = async () => {
        let detail = routineDetails[routineId]
        if (!detail || detail.status === 'loading') {
          const res = await loadRoutineDetail(routineId)
          if (res) detail = { nodes: res.nodes, edges: res.edges, status: res.status }
        }
        return detail
      }

      const detail = await fetchDetail()
      const nodes = detail?.nodes as any ?? []
      const edges = detail?.edges as any ?? []
      const validation = validateRoutine(nodes, edges)

      setRoutinePreflight(prev => ({ ...prev, [routineId]: validation.errors.length > 0 ? validation : null }))

      if (validation.errors.length > 0) {
        const message = validationMessage(validation) || 'Fix validation errors to run this routine'
        setRunErrors(prev => ({ ...prev, [key]: message }))
        return
      }
      setRunErrors(prev => ({ ...prev, [key]: '' }))

      setPendingRuns(prev => ({ ...prev, [key]: true }))
      try {
        const runStore = useRunStore.getState()
        const messageContext = buildExecutionContext({
          events: eventsRef.current,
          runsById: runStore.runs,
          threadId
        })
        const res = await startRun(routineId, threadId, messageContext)
        upsertRun(res.run, res.nodeRuns)
        if (messageId) {
          const existingRuns = cardRuns[messageId] ?? []
          if (existingRuns.length === 0) {
            const meta: RoutineRunMeta = {
              runId: res.run.id,
              runNumber: 1,
              routineId,
              status: res.run.status,
              nodeCount: routineDetails[routineId]?.nodes?.length ?? res.nodeRuns?.length ?? undefined,
              startedAt: res.run.startedAt ?? res.run.createdAt,
              finishedAt: res.run.finishedAt,
              sourceEventId
            }
            addRunToMessage(threadId, messageId, meta)
            setExpandedRunId(threadId, messageId, res.run.id)
          }
        }
        const payload: RoutineRunEventPayload = {
          runId: res.run.id,
          routineId,
          routineTitle,
          nodeCount: routineDetails[routineId]?.nodes?.length ?? res.nodeRuns?.length ?? undefined,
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
            type: 'routine_run',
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
        setRoutinePreflight(prev => ({ ...prev, [routineId]: null }))
      }
    },
    [
      threadId,
      pendingRuns,
      routineDetails,
      addEvent,
      scrollToBottom,
      upsertRun,
      validationMessage,
      loadRoutineDetail,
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
        const normalized = loaded.map(normalizeEventCodeOutputs)

        eventsRef.current = normalized
        setEvents(normalized)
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

    const modelMessages = buildContextMessages(eventsRef.current)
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

  // Fold any run events into their matching routine selection card.
  useEffect(() => {
    if (!threadId) return
    const selectionEvents = events.filter(e => {
      const payload = parseRoutineSelectionPayload(e)
      return !!payload && (payload.kind === 'routine-selection' || payload.kind === 'task-selection')
    })
    const selectionById = new Map<string, ThreadEvent>()
    const selectionByRoutine: Record<string, ThreadEvent[]> = {}
    selectionEvents.forEach(ev => {
      selectionById.set(ev.id, ev)
      const payload = parseRoutineSelectionPayload(ev)
      if (payload?.routineId) {
        selectionByRoutine[payload.routineId] = [...(selectionByRoutine[payload.routineId] ?? []), ev]
      }
    })

    const nextRuns: Record<string, RoutineRunMeta[]> = {}
    const counts: Record<string, number> = {}

    events.forEach(ev => {
      if (ev.type !== 'routine_run' && ev.type !== 'task_run') return
      const payload = parseRunPayload(ev)
      if (!payload?.runId) return
      const selectionId = (() => {
        if (payload.sourceEventId && selectionById.has(payload.sourceEventId)) return payload.sourceEventId
        if (payload.routineId && selectionByRoutine[payload.routineId]) {
          const earlier = selectionByRoutine[payload.routineId]
            .filter(sel => sel.seq <= ev.seq)
            .sort((a, b) => b.seq - a.seq)
          if (earlier.length > 0) return earlier[0].id
        }
        return null
      })()
      if (!selectionId) return
      const existing = cardRuns[selectionId] ?? []
      if (existing.length > 0) return
      const baseCount = Math.max(existing.length, counts[selectionId] ?? 0)
      const runNumber = baseCount + 1
      const meta: RoutineRunMeta = {
        runId: payload.runId,
        runNumber,
        routineId: payload.routineId,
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
            routineId: payload.routineId ?? '',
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
  }, [
    events,
    threadId,
    parseRunPayload,
    parseRoutineSelectionPayload,
    cardRuns,
    mergeRunLists,
    runs,
    upsertRun,
    setRunsForMessage
  ])

  const sendMessage = async (text: string) => {
    if (!threadId) return
    const content = text.trim()
    if (!content) return

    if (isRoutineSearchOpen && !selectedRoutineId) dismissRoutineSearch()

    try {
      const createdUser = await apiFetch<ThreadEvent>(`/thread/${threadId}/event`, {
        method: 'POST',
        body: JSON.stringify({ content })
      })

      setEvents(prev => [...prev, normalizeEventCodeOutputs(createdUser)])
      scrollToBottom()

      // show pending instantly (same UX as initial auto-run)
      beginPendingAssistant()

      const nextEvents = [...eventsRef.current, normalizeEventCodeOutputs(createdUser)]
      const modelMessages = buildContextMessages(nextEvents)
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

  useEffect(() => {
    if (!isRoutineSearchOpen || selectedRoutineId) return
    const lastEvent = events.length > 0 ? events[events.length - 1] : null
    if (!lastEvent) return
    if (lastEvent.type === 'message') dismissRoutineSearch()
  }, [events, dismissRoutineSearch, isRoutineSearchOpen, selectedRoutineId])

  return (
    <>
      <div className={styles.gutter}></div>
      <div className={styles.chatWrapper}>
        <div className={styles.chatContainer}>
          <div className={styles.fadeBefore} />
          {status === 'loading' && <div>Loading…</div>}
          {status === 'error' && <div>Failed to load messages.</div>}

          {events.map(e => {
            if (e.type === 'routine_run' || e.type === 'task_run') {
              const payload = parseRunPayload(e)
              const detail = payload?.routineId ? routineDetails[payload.routineId] : undefined
              const validation = payload?.routineId ? routineValidationById[payload.routineId] : undefined
              const runDisabledReason =
                detail?.status === 'idle' && validation && validation.errors.length > 0
                  ? validationMessage(validation) || 'Fix validation errors to run this routine'
                  : ''
              return (
                <RoutineRunTranscript
                  key={e.id}
                  event={e}
                  nodes={detail?.nodes}
                  routineStatus={detail?.status}
                  onEnsureRoutineLoaded={payload?.routineId ? loadRoutineDetail : undefined}
                  runDisabledReason={runDisabledReason || undefined}
                  onRunAgain={undefined}
                />
              )
            }

            if (e.type === 'routine' || e.type === 'task') {
              const payload = parseRoutineSelectionPayload(e)

              if (payload?.kind === 'routine-selection' || payload?.kind === 'task-selection') {
                const routineId = payload.routineId ?? payload.taskId
                const routineTitle = payload.routineTitle ?? payload.taskTitle ?? ''
                const detail = routineId ? routineDetails[routineId] : undefined
                const validation = routineId ? routineValidationById[routineId] : undefined
                const preflightResult = routineId ? routinePreflight[routineId] : null
                const selectionKey = routineId ? `${routineId}:${e.id}` : e.id
                const pending = pendingRuns[selectionKey]
                const error = runErrors[selectionKey]
                const messageRuns = cardRuns[e.id] ?? []
                const hasValidationErrors = !!validation && validation.errors.length > 0
                const isRunning = runsInFlightByMessageId[e.id]
                const alreadyRan = messageRuns.length > 0
                const runDisabled = hasValidationErrors || isRunning || alreadyRan
                const runLabel = 'Run'
                const runPending = pending

                return (
                  <RoutineMessageCard
                    key={e.id}
                    event={e}
                    routineId={routineId}
                    routineTitle={routineTitle}
                    nodes={detail?.nodes}
                    nodeCount={detail?.nodes?.length}
                    runs={messageRuns}
                    onEnsureRoutineLoaded={routineId ? loadRoutineDetail : undefined}
                    onRunRoutine={
                      routineId
                        ? () =>
                            beginRoutineRun({
                              routineId,
                              routineTitle,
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
                    onOpenRoutine={
                      routineId
                        ? () => router.push(`/routine/${routineId}`)
                        : undefined
                    }
                    onFocusNode={
                      routineId
                        ? (nodeId) =>
                            router.push(`/routine/${routineId}?focusNode=${encodeURIComponent(nodeId)}`)
                        : undefined
                    }
                  />
                )
              }

              // Hide search bubbles superseded by a later selection.
              if (latestRoutineSelection && e.seq < latestRoutineSelection.seq) {
                return null
              }

              // Hide if a user message occurred after this search and before any selection.
              if (
                lastUserMessageSeq &&
                lastUserMessageSeq > e.seq &&
                (!latestRoutineSelection || lastUserMessageSeq < latestRoutineSelection.seq)
              ) {
                return null
              }

              return (
                <RoutineSearchBubble
                  key={e.id}
                  query={routineQuery}
                  routines={filteredRoutines}
                  loading={routineStatus === 'loading'}
                  error={routineStatus === 'error'}
                  onQueryChange={setRoutineQuery}
                  onSelect={handleRoutineSelect}
                />
              )
            }

            if (e.type === "message" && (e.content || (e.codeOutputs?.length ?? 0) > 0)) {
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
          onRoutineClick={() => {
            void ensureRoutinesLoaded()
            void createRoutineEvent()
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
