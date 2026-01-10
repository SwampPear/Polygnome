'use client'

import { apiFetch } from '@/lib/api/api'
import { makeDebounced } from '@/lib/routine/saveDebounce'
import type { Bounds, Edge, Node, NodeType } from '@/lib/routine/types'
import { validateRoutine, type RoutineValidationResult } from '@/lib/routine/validate'
import { v4 as uid } from 'uuid'
import { create } from 'zustand'


export type Viewport = {
  x: number
  y: number
  zoom: number
}

type Connecting = {
  pointerId: number
  from: { nodeId: string; side: 'left' | 'right' }
  preview: { x: number; y: number } // WORLD px
}

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

type RoutineEditorState = {
  routineId: string | null
  saveStatus: SaveStatus

  nodes: Node[]
  edges: Edge[]
  viewport: Viewport
  validation: RoutineValidationResult

  bindRoutine: (routineId: string) => void
  unbindRoutine: () => void
  saveNow: () => Promise<void>

  selectedNodeId: string | null
  selectNode: (id: string) => void
  clearSelection: () => void

  setViewport: (next: Viewport | ((v: Viewport) => Viewport)) => void

  addNode: (opts?: {
    type?: NodeType
    bounds?: Partial<Bounds>
    at?: { x: number; y: number } // grid coords
  }) => void

  moveNode: (id: string, dx: number, dy: number) => void
  resizeNode: (id: string, dw: number, dh: number) => void

  editNode: (id: string, patch: Partial<Node> & Record<string, any>) => void
  deleteNode: (id: string) => void

  connecting: Connecting | null
  startConnect: (opts: {
    pointerId: number
    fromNodeId: string
    fromSide: 'left' | 'right'
    startWorld: { x: number; y: number }
  }) => void
  updateConnectPreview: (opts: { pointerId: number; world: { x: number; y: number } }) => void
  finishConnect: (opts: {
    pointerId: number
    toNodeId: string
    toSide: 'left' | 'right'
  }) => void
  cancelConnect: (pointerId: number) => void

  addEdge: (edge: Omit<Edge, 'id'>) => void
  deleteEdge: (id: string) => void

  pruneEdgesForNode: (nodeId: string) => void
  revalidate: () => void

  // internal
  _scheduleSave: () => void
  _flushSave: () => void
  _cancelSave: () => void
}

const clampInt = (n: number) => (Number.isFinite(n) ? Math.round(n) : 0)

// endpoint: adjust if your API differs
const putRoutineGraph = async (routineId: string, nodes: Node[], edges: Edge[]) => {
  await apiFetch(`/routine/${routineId}`, {
    method: 'PATCH',
    body: JSON.stringify({ nodes, edges })
  })
}

export const useRoutineEditorStore = create<RoutineEditorState>()((set, get) => {
  const debounced = makeDebounced(800, () => {
    void get().saveNow()
  })

  return {
    routineId: null,
    saveStatus: 'idle',

    nodes: [],
    edges: [],
    viewport: { x: 0, y: 0, zoom: 1 },
    validation: validateRoutine([], []),

    bindRoutine: (routineId) => {
      set({ routineId })
    },

    unbindRoutine: () => {
      debounced.cancel()
      set({ routineId: null, saveStatus: 'idle' })
    },

    saveNow: async () => {
      const s = get()
      if (!s.routineId) return

      set({ saveStatus: 'saving' })
      try {
        await putRoutineGraph(s.routineId, s.nodes, s.edges)
        set({ saveStatus: 'saved' })
      } catch {
        set({ saveStatus: 'error' })
      }
    },

    _scheduleSave: () => {
      // only save when bound to a routine
      if (!get().routineId) return
      set({ saveStatus: 'idle' })
      debounced.schedule()
    },
    _flushSave: () => {
      if (!get().routineId) return
      debounced.flush()
    },
    _cancelSave: () => {
      debounced.cancel()
    },

    selectedNodeId: null,
    selectNode: (id) => set({ selectedNodeId: id }),
    clearSelection: () => set({ selectedNodeId: null }),

    setViewport: (next) =>
      set((s) => ({
        viewport: typeof next === 'function' ? next(s.viewport) : next
      })),

    revalidate: () =>
      set((s) => ({
        validation: validateRoutine(s.nodes, s.edges)
      })),

    addNode: (opts) => {
      const type = opts?.type ?? 'prompt'
      const at = opts?.at

      const bounds: Bounds = {
        x: clampInt(opts?.bounds?.x ?? at?.x ?? 10),
        y: clampInt(opts?.bounds?.y ?? at?.y ?? 10),
        w: clampInt(opts?.bounds?.w ?? (type === 'prompt' ? 14 : 10)),
        h: clampInt(opts?.bounds?.h ?? 7)
      }

      const node: Node = { id: uid(), type, bounds } as Node

      set((s) => {
        const nodes = [...s.nodes, node]
        return { nodes, validation: validateRoutine(nodes, s.edges) }
      })
      get()._scheduleSave()
    },

    moveNode: (id, dx, dy) => {
      set((s) => {
        const nodes = s.nodes.map((n) =>
          n.id === id
            ? { ...n, bounds: { ...n.bounds, x: n.bounds.x + dx, y: n.bounds.y + dy } }
            : n
        )
        return { nodes, validation: validateRoutine(nodes, s.edges) }
      })
      get()._scheduleSave()
    },

    resizeNode: (id, dw, dh) => {
      set((s) => {
        const nodes = s.nodes.map((n) => {
          if (n.id !== id) return n
          const w = Math.max(2, n.bounds.w + dw)
          const h = Math.max(2, n.bounds.h + dh)
          return { ...n, bounds: { ...n.bounds, w, h } }
        })
        return { nodes, validation: validateRoutine(nodes, s.edges) }
      })
      get()._scheduleSave()
    },

    editNode: (id, patch) => {
      set((s) => {
        const nodes = s.nodes.map((n) => {
          if (n.id !== id) return n

          const next: any = { ...n, ...patch }

          if ((patch as any).data) next.data = { ...(n as any).data, ...(patch as any).data }
          if ((patch as any).bounds) next.bounds = { ...n.bounds, ...(patch as any).bounds }

          return next as Node
        })
        return { nodes, validation: validateRoutine(nodes, s.edges) }
      })
      get()._scheduleSave()
    },
    deleteNode: (id) => {
      set((s) => {
        const nextNodes = s.nodes.filter((n) => n.id !== id)
        if (nextNodes.length === s.nodes.length) return s // no-op if not found

        const nextEdges = s.edges.filter((e) => e.from.nodeId !== id && e.to.nodeId !== id)

        const nextSelected = s.selectedNodeId === id ? null : s.selectedNodeId
        const nextConnecting =
          s.connecting && (s.connecting.from.nodeId === id) ? null : s.connecting

        return {
          nodes: nextNodes,
          edges: nextEdges,
          selectedNodeId: nextSelected,
          connecting: nextConnecting,
          validation: validateRoutine(nextNodes, nextEdges)
        }
      })

      get()._scheduleSave()
    },

    connecting: null,

    startConnect: ({ pointerId, fromNodeId, fromSide, startWorld }) => {
      set({
        connecting: {
          pointerId,
          from: { nodeId: fromNodeId, side: fromSide },
          preview: { x: startWorld.x, y: startWorld.y }
        }
      })
    },

    updateConnectPreview: ({ pointerId, world }) => {
      set((s) => {
        if (!s.connecting || s.connecting.pointerId !== pointerId) return s
        return { connecting: { ...s.connecting, preview: { x: world.x, y: world.y } } }
      })
    },

    cancelConnect: (pointerId) => {
      set((s) => {
        if (!s.connecting || s.connecting.pointerId !== pointerId) return s
        return { connecting: null }
      })
    },

    addEdge: (edge) => {
      const id = uid()

      set((s) => {
        if (edge.from.nodeId === edge.to.nodeId) return s

        const hasFrom = s.nodes.some((n) => n.id === edge.from.nodeId)
        const hasTo = s.nodes.some((n) => n.id === edge.to.nodeId)
        if (!hasFrom || !hasTo) return s

        const dup = s.edges.some(
          (e) =>
            e.from.nodeId === edge.from.nodeId &&
            e.from.port === edge.from.port &&
            e.to.nodeId === edge.to.nodeId &&
            e.to.port === edge.to.port
        )
        if (dup) return s

        const edges = [...s.edges, { id, ...edge }]
        return { edges, validation: validateRoutine(s.nodes, edges) }
      })

      get()._scheduleSave()
    },

    finishConnect: ({ pointerId, toNodeId, toSide }) => {
      const s = get()
      if (!s.connecting || s.connecting.pointerId !== pointerId) return

      const from = s.connecting.from

      const normalized = {
        from: { nodeId: from.nodeId, port: from.side },
        to: { nodeId: toNodeId, port: toSide }
      }

      get().addEdge(normalized)
      set({ connecting: null })
    },

    deleteEdge: (id) => {
      set((s) => {
        const edges = s.edges.filter((e) => e.id !== id)
        return { edges, validation: validateRoutine(s.nodes, edges) }
      })
      get()._scheduleSave()
    },

    pruneEdgesForNode: (nodeId) => {
      set((s) => {
        const edges = s.edges.filter((e) => e.from.nodeId !== nodeId && e.to.nodeId !== nodeId)
        return { edges, validation: validateRoutine(s.nodes, edges) }
      })
      get()._scheduleSave()
    }
  }
})
