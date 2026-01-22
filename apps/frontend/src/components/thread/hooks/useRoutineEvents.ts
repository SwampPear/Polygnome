import { apiFetch } from '@/lib/api/api'
import { RoutineEventPayload, ThreadEvent } from '@/lib/chat/types'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

type RoutineSummary = {
  id: string
  title: string
}

type GetRoutinesResponse = {
  routines: RoutineSummary[]
  tasks?: RoutineSummary[]
}

type RoutineDetailResponse = {
  routine?: {
    id: string
    title: string
    nodes?: any[]
    edges?: any[]
  }
  nodes?: any[]
  task?: {
    id: string
    title: string
    nodes?: any[]
    edges?: any[]
  }
}

type RoutineNodeSummary = {
  id: string
  type: string
  title: string
  data?: any
} & Record<string, any>

type RoutineEdgeSummary = {
  id?: string
  from?: { nodeId?: string; port?: string }
  to?: { nodeId?: string; port?: string }
} & Record<string, any>

export type RoutineSelectionPayload = {
  kind: 'routine-selection' | 'task-selection'
  routineId?: string
  taskId?: string
  routineTitle?: string
  taskTitle?: string
}

type RoutineEventsArgs = {
  threadId: string
  displayEvents: ThreadEvent[]
  onAddEvent: (event: ThreadEvent) => void
  scrollToBottom: () => void
}

export const useRoutineEvents = ({ threadId, displayEvents, onAddEvent, scrollToBottom }: RoutineEventsArgs) => {
  const [routineOptions, setRoutineOptions] = useState<RoutineSummary[]>([])
  const [routineStatus, setRoutineStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [routineQuery, setRoutineQuery] = useState('')
  const [routineDetails, setRoutineDetails] = useState<
    Record<string, { nodes: RoutineNodeSummary[]; edges: RoutineEdgeSummary[]; status: 'idle' | 'loading' | 'error' }>
  >({})
  const [executingNodeIds, setExecutingNodeIds] = useState<Record<string, boolean>>({})

  const routineLoadRef = useRef(false)
  const executedNodesRef = useRef<Set<string>>(new Set())

  const parseRoutineSelectionPayload = useCallback((e: ThreadEvent): RoutineSelectionPayload | null => {
    if (e.type !== 'routine' && e.type !== 'task') return null

    let payload: RoutineEventPayload | null = null
    if (typeof e.payload === 'string') {
      try {
        payload = JSON.parse(e.payload) as RoutineEventPayload
      } catch {
        payload = null
      }
    } else {
      payload = e.payload ?? null as any
    }

    if (!payload || (payload.kind !== 'routine-selection' && payload.kind !== 'task-selection')) return null

    const routineId = payload.routineId ?? payload.taskId
    return {
      ...payload,
      routineId: routineId ? String(routineId) : undefined,
      routineTitle: payload.routineTitle ?? payload.taskTitle
    } as any
  }, [])

  const latestRoutineSelection = useMemo(() => {
    let latest: { routineTitle: string; seq: number; routineId?: string } | null = null
    for (const e of displayEvents) {
      const payload = parseRoutineSelectionPayload(e)
      if (payload && (!latest || e.seq > latest.seq)) {
        latest = { routineTitle: payload.routineTitle ?? payload.taskTitle ?? '', seq: e.seq, routineId: payload.routineId }
      }
    }
    return latest
  }, [displayEvents, parseRoutineSelectionPayload])

  const lastUserMessageSeq = useMemo(() => {
    const userMsgs = displayEvents
      .filter(m => m.type === 'message' && m.content && (m.role ?? 'user') === 'user')
      .map(m => m.seq)
    if (userMsgs.length === 0) return null
    return Math.max(...userMsgs)
  }, [displayEvents])

  const filteredRoutines = useMemo(() => {
    const q = routineQuery.trim().toLowerCase()
    if (!q) return routineOptions
    return routineOptions.filter(r => (r.title ?? '').toLowerCase().includes(q))
  }, [routineOptions, routineQuery])

  const normalizeRoutineNodes = useCallback((raw: any): RoutineNodeSummary[] => {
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

  const normalizeRoutineEdges = useCallback((raw: any): RoutineEdgeSummary[] => {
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
      .filter((e): e is RoutineEdgeSummary => !!e)
  }, [])

  const loadRoutineDetail = useCallback(
    async (routineId: string) => {
      if (!routineId) return null

      setRoutineDetails(prev => ({
        ...prev,
        [routineId]: prev[routineId] ?? { nodes: [], edges: [], status: 'loading' }
      }))
      
      try {
        const res = await apiFetch<RoutineDetailResponse>(`/routine/${routineId}`, { method: 'GET' })
        const nodes = (res as any)?.routine?.nodes ?? (res as any)?.task?.nodes ?? (res as any)?.nodes ?? []
        const edges = (res as any)?.routine?.edges ?? (res as any)?.task?.edges ?? (res as any)?.edges ?? []
        const mapped = normalizeRoutineNodes(nodes)
        const mappedEdges = normalizeRoutineEdges(edges)
        setRoutineDetails(prev => ({
          ...prev,
          [routineId]: { nodes: mapped, edges: mappedEdges, status: 'idle' }
        }))
        return { nodes: mapped, edges: mappedEdges, status: 'idle' as const }
      } catch {
        setRoutineDetails(prev => ({
          ...prev,
          [routineId]: { nodes: [], edges: [], status: 'error' }
        }))
        return { nodes: [], edges: [], status: 'error' as const }
      }
    },
    [normalizeRoutineNodes, normalizeRoutineEdges]
  )

  // Load selected routine detail (nodes) when a selection exists.
  useEffect(() => {
    const routineSelections = displayEvents
      .map(parseRoutineSelectionPayload)
      .filter((p): p is RoutineSelectionPayload => !!p)
      .map(p => p.routineId)
      .filter((id): id is string => !!id)

    routineSelections.forEach(routineId => {
      if (routineDetails[routineId]) return

      void loadRoutineDetail(routineId)
    })
  }, [displayEvents, parseRoutineSelectionPayload, loadRoutineDetail, routineDetails])

  // Execute new routine nodes once per node.
  useEffect(() => {
    Object.values(routineDetails).forEach(detail => {
      detail.nodes.forEach(node => {
        const nodeKey = node.id || node.title
        if (!nodeKey) return
        if (executedNodesRef.current.has(nodeKey)) return
        executedNodesRef.current.add(nodeKey)
        setExecutingNodeIds(prev => ({ ...prev, [node.id]: true }))
      })
    })
  }, [routineDetails])

  const isRoutineSelection = (e: ThreadEvent) => {
    return !!parseRoutineSelectionPayload(e)
  }

  const ensureRoutinesLoaded = useCallback(async () => {
    if (routineLoadRef.current) return
    routineLoadRef.current = true
    setRoutineStatus('loading')
    try {
      const res = await apiFetch<GetRoutinesResponse>('/routine', { method: 'GET' })
      const routines = Array.isArray(res.routines) ? res.routines : Array.isArray(res.tasks) ? res.tasks : []
      setRoutineOptions(routines)
      setRoutineStatus('idle')
    } catch {
      setRoutineStatus('error')
    }
  }, [])

  // Auto-load routines whenever a routine bubble is present (helps when reloading an existing thread).
  useEffect(() => {
    const hasRoutineBubble = displayEvents.some(e => e.type === 'routine' || e.type === 'task')
    if (hasRoutineBubble) {
      void ensureRoutinesLoaded()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayEvents])

  const createRoutineEvent = useCallback(async () => {
    if (!threadId) return

    try {
      const createdRoutineEvent = await apiFetch<ThreadEvent>(`/thread/${threadId}/event`, {
        method: 'POST',
        body: JSON.stringify({
          type: 'routine',
          role: 'system',
          content: '',
          payload: { kind: 'routine-search' }
        })
      })

      onAddEvent(createdRoutineEvent)
      scrollToBottom()
    } catch (err: any) {
      console.error('Failed to create routine event', err)
    }
  }, [onAddEvent, scrollToBottom, threadId])

  const handleRoutineSelect = useCallback(
    async (routine: RoutineSummary) => {
      if (!threadId) return

      try {
        const payload = {
          kind: 'routine-selection',
          routineId: routine.id,
          routineTitle: routine.title ?? ''
        }

        const createdRoutineEvent = await apiFetch<ThreadEvent>(`/thread/${threadId}/event`, {
          method: 'POST',
          body: JSON.stringify({
            type: 'routine',
            role: 'system',
            content: '',
            payload
          })
        })

        onAddEvent(createdRoutineEvent)
        setRoutineQuery('')
        void loadRoutineDetail(routine.id)
        scrollToBottom()
      } catch (err: any) {
        console.error('Failed to create routine selection event', err)
      }
    },
    [loadRoutineDetail, onAddEvent, scrollToBottom, threadId]
  )

  return {
    routineQuery,
    setRoutineQuery,
    filteredRoutines,
    routineStatus,
    routineDetails,
    executingNodeIds,
    latestRoutineSelection,
    lastUserMessageSeq,
    ensureRoutinesLoaded,
    createRoutineEvent,
    handleRoutineSelect,
    loadRoutineDetail,
    parseRoutineSelectionPayload,
    isRoutineSelection
  }
}
