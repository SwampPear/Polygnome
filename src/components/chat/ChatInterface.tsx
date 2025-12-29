'use client'

import ChatBar from '@/components/chat/ChatBar'
import { Bubble, PendingBubble, TaskSearchBubble, TaskSelectionBubble } from '@/components/chat/ChatBubble'
import { apiFetch } from '@/lib/api/api'
import { NDJSONChunk, PendingAssistant, TaskEventPayload, ThreadEvent } from '@/lib/chat/types'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import styles from './ChatInterface.module.css'

type GetEventsResponse = {
  threadId: string
  events: ThreadEvent[]
}

type TaskSummary = {
  id: string
  title: string
}

type GetTasksResponse = {
  tasks: TaskSummary[]
}

type TaskDetailResponse = {
  task?: {
    id: string
    title: string
    nodes?: any[]
    edges?: any[]
  }
  nodes?: any[]
}

type TaskNodeSummary = {
  id: string
  type: string
  title: string
}

type TaskSelectionPayload = {
  kind: 'task-selection'
  taskId?: string
  taskTitle?: string
}

const ChatInterface = () => {
  const params = useParams<{ slug: string }>()
  const threadId = useMemo(() => params?.slug ?? '', [params])

  const [events, setEvents] = useState<ThreadEvent[]>([])
  const [pendingAssistant, setPendingAssistant] = useState<PendingAssistant | null>(null)
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [taskOptions, setTaskOptions] = useState<TaskSummary[]>([])
  const [taskStatus, setTaskStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [taskQuery, setTaskQuery] = useState('')
  const [taskDetails, setTaskDetails] = useState<Record<string, { nodes: TaskNodeSummary[]; status: 'idle' | 'loading' | 'error' }>>({})
  const [executingNodeIds, setExecutingNodeIds] = useState<Record<string, boolean>>({})

  const bottomRef = useRef<HTMLDivElement | null>(null)

  // used to avoid stale state while streaming
  const pendingContentRef = useRef('')
  const abortRef = useRef<AbortController | null>(null)
  const executedNodesRef = useRef<Set<string>>(new Set())

  // prevent double-auto-generation on initial load / rerenders
  const autoRanRef = useRef(false)
  const taskLoadRef = useRef(false)
  const isMountedRef = useRef(true)

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }

  const stopLLMStream = () => {
    abortRef.current?.abort()
    abortRef.current = null
  }

  // Shows the pending bubble immediately (before any awaits)
  const beginPendingAssistant = () => {
    pendingContentRef.current = ''
    setPendingAssistant(prev => {
      if (prev?.status === 'streaming') return prev
      return {
        tempId: `tmp_${Date.now()}`,
        role: 'assistant',
        content: '',
        status: 'streaming'
      }
    })
    scrollToBottom()
  }

  const messages = useMemo(() => {
    return events
      .filter(e => e.threadId === threadId)
      .filter(e => e.type === 'message' && e.content)
      .slice()
      .sort((a, b) => a.seq - b.seq)
  }, [events, threadId])

  const displayEvents = useMemo(() => {
    return events
      .filter(e => e.threadId === threadId)
      .slice()
      .sort((a, b) => a.seq - b.seq)
  }, [events, threadId])

  const filteredTasks = useMemo(() => {
    const q = taskQuery.trim().toLowerCase()
    if (!q) return taskOptions
    return taskOptions.filter(t => (t.title ?? '').toLowerCase().includes(q))
  }, [taskOptions, taskQuery])

  const parseTaskSelectionPayload = useCallback((e: ThreadEvent): TaskSelectionPayload | null => {
    if (e.type !== 'task') return null

    let payload: TaskEventPayload | null = null
    if (typeof e.payload === 'string') {
      try {
        payload = JSON.parse(e.payload) as TaskEventPayload
      } catch {
        payload = null
      }
    } else {
      payload = e.payload ?? null
    }

    if (!payload || payload.kind !== 'task-selection') return null

    const taskId = payload.taskId ? String(payload.taskId) : undefined
    return { ...payload, taskId }
  }, [])

  const latestTaskSelection = useMemo(() => {
    let latest: { taskTitle: string; seq: number; taskId?: string } | null = null
    for (const e of displayEvents) {
      const payload = parseTaskSelectionPayload(e)
      if (payload && (!latest || e.seq > latest.seq)) {
        latest = { taskTitle: payload.taskTitle ?? '', seq: e.seq, taskId: payload.taskId }
      }
    }
    return latest
  }, [displayEvents, parseTaskSelectionPayload])

  const lastUserMessageSeq = useMemo(() => {
    const userMsgs = messages.filter(m => (m.role ?? 'user') === 'user')
    if (userMsgs.length === 0) return null
    return Math.max(...userMsgs.map(m => m.seq))
  }, [messages])

  // Mark component unmounted for async safety.
  useEffect(() => {
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const executeTaskNode = useCallback((node: TaskNodeSummary) => {
    setExecutingNodeIds(prev => ({ ...prev, [node.id]: true }))
    if (typeof window !== 'undefined') {
      alert(node.title?.trim() || node.id || 'Executing task node')
    }
  }, [])

  // Load selected task detail (nodes) when a selection exists.
  useEffect(() => {
    const taskSelections = displayEvents
      .map(parseTaskSelectionPayload)
      .filter((p): p is TaskSelectionPayload => !!p)
      .map(p => p.taskId)
      .filter((id): id is string => !!id)

    taskSelections.forEach(taskId => {
      if (taskDetails[taskId]) return

      setTaskDetails(prev => ({
        ...prev,
        [taskId]: { nodes: [], status: 'loading' }
      }))

      void (async () => {
        try {
          const res = await apiFetch<TaskDetailResponse>(`/task/${taskId}`, { method: 'GET' })
          if (!isMountedRef.current) return
          const nodes = (res as any)?.task?.nodes ?? (res as any)?.nodes ?? []
          const mapped = Array.isArray(nodes)
            ? nodes.map((n: any) => ({
                id: n?.id ?? '',
                type: n?.type ?? '',
                title: n?.title ?? ''
              }))
            : []
          setTaskDetails(prev => ({
            ...prev,
            [taskId]: { nodes: mapped, status: 'idle' }
          }))
        } catch {
          if (!isMountedRef.current) return
          setTaskDetails(prev => ({
            ...prev,
            [taskId]: { nodes: [], status: 'error' }
          }))
        }
      })()
    })
  }, [displayEvents, taskDetails, parseTaskSelectionPayload])

  // Execute new task nodes once per node.
  useEffect(() => {
    Object.values(taskDetails).forEach(detail => {
      detail.nodes.forEach(node => {
        const nodeKey = node.id || node.title
        if (!nodeKey) return
        if (executedNodesRef.current.has(nodeKey)) return
        executedNodesRef.current.add(nodeKey)
        executeTaskNode({ ...node, id: node.id || nodeKey })
      })
    })
  }, [taskDetails, executeTaskNode])

  const isTaskSelection = (e: ThreadEvent) => {
    return !!parseTaskSelectionPayload(e)
  }

  const buildModelMessages = (evs: ThreadEvent[]) => {
    return evs
      .filter(e => e.type === 'message' && e.content)
      .slice()
      .sort((a, b) => a.seq - b.seq)
      .map(e => ({
        role: e.role ?? 'user',
        content: e.content ?? ''
      }))
  }

  const startLLMStream = async (modelMessages: { role: string; content: string }[]) => {
    stopLLMStream()

    const ac = new AbortController()
    abortRef.current = ac

    // ensure bubble is visible immediately
    beginPendingAssistant()

    const res = await fetch('http://api.lvh.me:4000/api/v1/llm/chat/stream', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      signal: ac.signal,
      body: JSON.stringify({
        modelId: 'poly:local:llama3.2',
        temperature: 0.7,
        messages: modelMessages
      })
    })

    if (!res.ok || !res.body) {
      const text = await res.text().catch(() => '')
      setPendingAssistant(prev =>
        prev ? { ...prev, status: 'error', content: text || `Stream failed (${res.status}).` } : null
      )
      return
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    try {
      while (true) {
        const { value, done } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        buffer = buffer.replaceAll('\r\n', '\n')

        let nl = buffer.indexOf('\n')
        while (nl !== -1) {
          const rawLine = buffer.slice(0, nl)
          buffer = buffer.slice(nl + 1)
          nl = buffer.indexOf('\n')

          const line = rawLine.trim()
          if (!line) continue

          let msg: NDJSONChunk
          try {
            msg = JSON.parse(line)
          } catch {
            console.error('Bad NDJSON line:', line)
            continue
          }

          if (msg.type === 'delta') {
            pendingContentRef.current += msg.delta ?? ''
            setPendingAssistant(prev => {
              const next =
                prev ??
                ({ tempId: `tmp_${Date.now()}`, role: 'assistant', content: '', status: 'streaming' } as const)
              return { ...next, content: pendingContentRef.current, status: 'streaming' }
            })
            scrollToBottom()
            continue
          }

          if (msg.type === 'error') {
            setPendingAssistant(prev =>
              prev
                ? { ...prev, status: 'error', content: msg.error ?? 'Something went wrong.' }
                : {
                    tempId: `tmp_${Date.now()}`,
                    role: 'assistant',
                    content: msg.error ?? 'Something went wrong.',
                    status: 'error'
                  }
            )
            continue
          }

          if (msg.type === 'done') {
            stopLLMStream()
            scrollToBottom()
            return
          }
        }
      }
    } catch {
      // aborted or network error
    }
  }

  const persistAssistantFromPending = async () => {
    if (!threadId) return

    const assistantText = pendingContentRef.current.trim()
    if (!assistantText) {
      setPendingAssistant(null)
      return
    }

    const createdAssistant = await apiFetch<ThreadEvent>(`/thread/${threadId}/event`, {
      method: 'POST',
      body: JSON.stringify({ content: assistantText, role: 'assistant' })
    })

    setEvents(prev => [...prev, createdAssistant])
    setPendingAssistant(null)
    pendingContentRef.current = ''
    scrollToBottom()
  }

  // Load thread events for the current thread.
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
        pendingContentRef.current = ''
        setStatus('idle')
        scrollToBottom()
      } catch {
        setStatus('error')
      }
    }

    load()
    return () => stopLLMStream()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadId])

  // Kick off the initial assistant response (and show the pending bubble) once the first user
  // message is loaded from the API.
  useEffect(() => {
    if (!threadId) return
    if (autoRanRef.current) return
    if (status !== 'idle') return

    const threadEvents = events.filter(e => e.threadId === threadId)

    const msgEvents = threadEvents
      .filter(e => e.type === 'message' && e.content)
      .slice()
      .sort((a, b) => a.seq - b.seq)

    const hasAssistant = msgEvents.some(e => e.role === 'assistant')
    const userCount = msgEvents.filter(e => (e.role ?? 'user') === 'user').length
    const shouldAutoGenerate = !hasAssistant && userCount === 1

    if (!shouldAutoGenerate) return

    autoRanRef.current = true
    beginPendingAssistant()

    const modelMessages = buildModelMessages(threadEvents)
    void (async () => {
      try {
        await startLLMStream(modelMessages)
        await persistAssistantFromPending()
      } catch (err: any) {
        setPendingAssistant({
          tempId: `tmp_${Date.now()}`,
          role: 'assistant',
          content: err?.message ?? 'Failed to start assistant.',
          status: 'error'
        })
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, status, threadId])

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
      await startLLMStream(modelMessages)
      await persistAssistantFromPending()
    } catch (err: any) {
      setPendingAssistant({
        tempId: `tmp_${Date.now()}`,
        role: 'assistant',
        content: err?.message ?? 'Failed to send message.',
        status: 'error'
      })
    }
  }

  const ensureTasksLoaded = async () => {
    if (taskLoadRef.current) return
    taskLoadRef.current = true
    setTaskStatus('loading')
    try {
      const res = await apiFetch<GetTasksResponse>('/task', { method: 'GET' })
      setTaskOptions(Array.isArray(res.tasks) ? res.tasks : [])
      setTaskStatus('idle')
    } catch {
      setTaskStatus('error')
    }
  }

  // Auto-load tasks whenever a task bubble is present (helps when reloading an existing thread).
  useEffect(() => {
    const hasTaskBubble = displayEvents.some(e => e.type === 'task')
    if (hasTaskBubble) {
      void ensureTasksLoaded()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayEvents])

  const createTaskEvent = async () => {
    if (!threadId) return

    try {
      const createdTaskEvent = await apiFetch<ThreadEvent>(`/thread/${threadId}/event`, {
        method: 'POST',
        body: JSON.stringify({
          type: 'task',
          role: 'system',
          content: '',
          payload: { kind: 'task-search' }
        })
      })

      setEvents(prev => [...prev, createdTaskEvent])
      scrollToBottom()
    } catch (err: any) {
      console.error('Failed to create task event', err)
    }
  }

  const handleTaskSelect = async (task: TaskSummary) => {
    if (!threadId) return

    try {
      const payload = {
        kind: 'task-selection',
        taskId: task.id,
        taskTitle: task.title ?? ''
      }

      const createdTaskEvent = await apiFetch<ThreadEvent>(`/thread/${threadId}/event`, {
        method: 'POST',
        body: JSON.stringify({
          type: 'task',
          role: 'system',
          content: '',
          payload
        })
      })

      setEvents(prev => [...prev, createdTaskEvent])
      setTaskQuery('')
      scrollToBottom()
    } catch (err: any) {
      console.error('Failed to create task selection event', err)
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

          {displayEvents.map(e => {
            if (e.type === 'task') {
              const payload = parseTaskSelectionPayload(e)

              if (payload?.kind === 'task-selection') {
                const detail = payload.taskId ? taskDetails[payload.taskId] : undefined
                return (
                  <TaskSelectionBubble
                    key={e.id}
                    taskTitle={payload.taskTitle ?? ''}
                    nodes={detail?.nodes}
                    status={detail?.status ?? (payload.taskId ? 'loading' : 'idle')}
                    executingNodeIds={executingNodeIds}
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
        <ChatBar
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
