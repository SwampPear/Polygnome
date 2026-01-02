import { apiFetch } from '@/lib/api/api'
import { TaskEventPayload, ThreadEvent } from '@/lib/chat/types'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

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
  data?: any
} & Record<string, any>

type TaskEdgeSummary = {
  id?: string
  from?: { nodeId?: string; port?: string }
  to?: { nodeId?: string; port?: string }
} & Record<string, any>

export type TaskSelectionPayload = {
  kind: 'task-selection'
  taskId?: string
  taskTitle?: string
}

type TaskEventsArgs = {
  threadId: string
  displayEvents: ThreadEvent[]
  onAddEvent: (event: ThreadEvent) => void
  scrollToBottom: () => void
}

export const useTaskEvents = ({ threadId, displayEvents, onAddEvent, scrollToBottom }: TaskEventsArgs) => {
  const [taskOptions, setTaskOptions] = useState<TaskSummary[]>([])
  const [taskStatus, setTaskStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [taskQuery, setTaskQuery] = useState('')
  const [taskDetails, setTaskDetails] = useState<
    Record<string, { nodes: TaskNodeSummary[]; edges: TaskEdgeSummary[]; status: 'idle' | 'loading' | 'error' }>
  >({})
  const [executingNodeIds, setExecutingNodeIds] = useState<Record<string, boolean>>({})

  const taskLoadRef = useRef(false)
  const executedNodesRef = useRef<Set<string>>(new Set())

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
      payload = e.payload ?? null as any
    }

    if (!payload || payload.kind !== 'task-selection') return null

    const taskId = payload.taskId ? String(payload.taskId) : undefined
    return { ...payload, taskId } as any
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
    const userMsgs = displayEvents
      .filter(m => m.type === 'message' && m.content && (m.role ?? 'user') === 'user')
      .map(m => m.seq)
    if (userMsgs.length === 0) return null
    return Math.max(...userMsgs)
  }, [displayEvents])

  const filteredTasks = useMemo(() => {
    const q = taskQuery.trim().toLowerCase()
    if (!q) return taskOptions
    return taskOptions.filter(t => (t.title ?? '').toLowerCase().includes(q))
  }, [taskOptions, taskQuery])

  const normalizeTaskNodes = useCallback((raw: any): TaskNodeSummary[] => {
    const tryParseString = (value: string) => {
      // first attempt standard JSON.parse
      try {
        return JSON.parse(value)
      } catch {
        // some backends return base64-encoded JSON blobs; try to decode once
        try {
          const decoded = atob(value)
          return JSON.parse(decoded)
        } catch {
          return null
        }
      }
    }

    let nodes: any = raw
    if (typeof raw === 'string') {
      nodes = tryParseString(raw) ?? []
    } else if (!Array.isArray(raw) && raw != null && typeof raw === 'object' && 'data' in raw) {
      // datatypes.JSON can sometimes arrive as { data: [...] }
      const maybeArray = (raw as any).data
      nodes = Array.isArray(maybeArray) ? maybeArray : []
    }

    if (!Array.isArray(nodes)) return []

    return nodes.map((n: any, idx: number) => {
      const id = typeof n?.id === 'string' && n.id.trim() ? n.id : `node_${idx}`
      const type = typeof n?.type === 'string' && n.type.trim() ? n.type : 'node'
      const title =
        typeof n?.title === 'string' && n.title.trim()
          ? n.title
          : typeof n?.data?.title === 'string' && n.data.title.trim()
            ? n.data.title
            : ''
      return { ...n, id, type, title }
    })
  }, [])

  const normalizeTaskEdges = useCallback((raw: any): TaskEdgeSummary[] => {
    const tryParseString = (value: string) => {
      try {
        return JSON.parse(value)
      } catch {
        try {
          const decoded = atob(value)
          return JSON.parse(decoded)
        } catch {
          return null
        }
      }
    }

    let edges: any = raw
    if (typeof raw === 'string') {
      edges = tryParseString(raw) ?? []
    } else if (!Array.isArray(raw) && raw != null && typeof raw === 'object' && 'data' in raw) {
      const maybeArray = (raw as any).data
      edges = Array.isArray(maybeArray) ? maybeArray : []
    }

    if (!Array.isArray(edges)) return []

    return edges
      .map((e: any) => (e && typeof e === 'object' ? { ...e } : null))
      .filter((e): e is TaskEdgeSummary => !!e)
  }, [])

  const loadTaskDetail = useCallback(
    async (taskId: string) => {
      if (!taskId) return null

      setTaskDetails(prev => ({
        ...prev,
        [taskId]: prev[taskId] ?? { nodes: [], edges: [], status: 'loading' }
      }))
      
      try {
        const res = await apiFetch<TaskDetailResponse>(`/task/${taskId}`, { method: 'GET' })
        const nodes = (res as any)?.task?.nodes ?? (res as any)?.nodes ?? []
        const edges = (res as any)?.task?.edges ?? (res as any)?.edges ?? []
        const mapped = normalizeTaskNodes(nodes)
        const mappedEdges = normalizeTaskEdges(edges)
        setTaskDetails(prev => ({
          ...prev,
          [taskId]: { nodes: mapped, edges: mappedEdges, status: 'idle' }
        }))
        return { nodes: mapped, edges: mappedEdges, status: 'idle' as const }
      } catch {
        setTaskDetails(prev => ({
          ...prev,
          [taskId]: { nodes: [], edges: [], status: 'error' }
        }))
        return { nodes: [], edges: [], status: 'error' as const }
      }
    },
    [normalizeTaskNodes, normalizeTaskEdges]
  )

  // Load selected task detail (nodes) when a selection exists.
  useEffect(() => {
    const taskSelections = displayEvents
      .map(parseTaskSelectionPayload)
      .filter((p): p is TaskSelectionPayload => !!p)
      .map(p => p.taskId)
      .filter((id): id is string => !!id)

    taskSelections.forEach(taskId => {
      if (taskDetails[taskId]) return

      void loadTaskDetail(taskId)
    })
  }, [displayEvents, parseTaskSelectionPayload, loadTaskDetail, taskDetails])

  // Execute new task nodes once per node.
  useEffect(() => {
    Object.values(taskDetails).forEach(detail => {
      detail.nodes.forEach(node => {
        const nodeKey = node.id || node.title
        if (!nodeKey) return
        if (executedNodesRef.current.has(nodeKey)) return
        executedNodesRef.current.add(nodeKey)
        setExecutingNodeIds(prev => ({ ...prev, [node.id]: true }))
      })
    })
  }, [taskDetails])

  const isTaskSelection = (e: ThreadEvent) => {
    return !!parseTaskSelectionPayload(e)
  }

  const ensureTasksLoaded = useCallback(async () => {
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
  }, [])

  // Auto-load tasks whenever a task bubble is present (helps when reloading an existing thread).
  useEffect(() => {
    const hasTaskBubble = displayEvents.some(e => e.type === 'task')
    if (hasTaskBubble) {
      void ensureTasksLoaded()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayEvents])

  const createTaskEvent = useCallback(async () => {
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

      onAddEvent(createdTaskEvent)
      scrollToBottom()
    } catch (err: any) {
      console.error('Failed to create task event', err)
    }
  }, [onAddEvent, scrollToBottom, threadId])

  const handleTaskSelect = useCallback(
    async (task: TaskSummary) => {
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

        onAddEvent(createdTaskEvent)
        setTaskQuery('')
        void loadTaskDetail(task.id)
        scrollToBottom()
      } catch (err: any) {
        console.error('Failed to create task selection event', err)
      }
    },
    [loadTaskDetail, onAddEvent, scrollToBottom, threadId]
  )

  return {
    taskQuery,
    setTaskQuery,
    filteredTasks,
    taskStatus,
    taskDetails,
    executingNodeIds,
    latestTaskSelection,
    lastUserMessageSeq,
    ensureTasksLoaded,
    createTaskEvent,
    handleTaskSelect,
    loadTaskDetail,
    parseTaskSelectionPayload,
    isTaskSelection
  }
}
