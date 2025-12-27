import type { Bounds, Edge, Node, NodeType } from '@/lib/task/types'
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

type TaskEditorState = {
  nodes: Node[]
  edges: Edge[]
  viewport: Viewport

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

  // connecting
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

  // edges
  addEdge: (edge: Omit<Edge, 'id'>) => void
  deleteEdge: (id: string) => void

  // hygiene (optional but recommended)
  pruneEdgesForNode: (nodeId: string) => void
}

const uid = () => crypto.randomUUID()
const clampInt = (n: number) => (Number.isFinite(n) ? Math.round(n) : 0)

export const useTaskEditorStore = create<TaskEditorState>()((set, get) => ({
  nodes: [],
  edges: [],
  viewport: { x: 0, y: 0, zoom: 1 },

  selectedNodeId: null,
  selectNode: (id) => set({ selectedNodeId: id }),
  clearSelection: () => set({ selectedNodeId: null }),

  setViewport: (next) =>
    set((s) => ({
      viewport: typeof next === 'function' ? next(s.viewport) : next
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

    const node: Node = {
      id: uid(),
      type,
      bounds
    } as Node

    set((s) => ({ nodes: [...s.nodes, node] }))
  },

  moveNode: (id, dx, dy) =>
    set((s) => ({
      nodes: s.nodes.map((n) =>
        n.id === id
          ? { ...n, bounds: { ...n.bounds, x: n.bounds.x + dx, y: n.bounds.y + dy } }
          : n
      )
    })),

  resizeNode: (id, dw, dh) =>
    set((s) => ({
      nodes: s.nodes.map((n) => {
        if (n.id !== id) return n
        const w = Math.max(2, n.bounds.w + dw)
        const h = Math.max(2, n.bounds.h + dh)
        return { ...n, bounds: { ...n.bounds, w, h } }
      })
    })),

  editNode: (id, patch) =>
    set((s) => ({
      nodes: s.nodes.map((n) => {
        if (n.id !== id) return n

        const next: any = { ...n, ...patch }

        // deep-merge data
        if ((patch as any).data) {
          next.data = { ...(n as any).data, ...(patch as any).data }
        }

        // deep-merge bounds (nice to have)
        if ((patch as any).bounds) {
          next.bounds = { ...n.bounds, ...(patch as any).bounds }
        }

        return next as Node
      })
    })),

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
      // no self edges
      if (edge.from.nodeId === edge.to.nodeId) return s

      // both nodes must exist (prevents dangling edges)
      const hasFrom = s.nodes.some((n) => n.id === edge.from.nodeId)
      const hasTo = s.nodes.some((n) => n.id === edge.to.nodeId)
      if (!hasFrom || !hasTo) return s

      // prevent exact duplicates
      const dup = s.edges.some(
        (e) =>
          e.from.nodeId === edge.from.nodeId &&
          e.from.side === edge.from.side &&
          e.to.nodeId === edge.to.nodeId &&
          e.to.side === edge.to.side
      )
      if (dup) return s

      return { edges: [...s.edges, { id, ...edge }] }
    })
  },

  finishConnect: ({ pointerId, toNodeId, toSide }) => {
    const s = get()
    if (!s.connecting || s.connecting.pointerId !== pointerId) return

    const from = s.connecting.from

    // If you want “direction” to always be right -> left when possible:
    // - right -> left : from is source, to is target
    // - left -> right : invert (so visual flow stays consistent)
    // - otherwise: keep as-is
    const normalized =
      from.side === 'right' && toSide === 'left'
        ? { from, to: { nodeId: toNodeId, side: toSide } }
        : from.side === 'left' && toSide === 'right'
          ? { from: { nodeId: toNodeId, side: toSide }, to: from }
          : { from, to: { nodeId: toNodeId, side: toSide } }

    // don’t connect to itself (extra guard)
    if (normalized.from.nodeId === normalized.to.nodeId) {
      set({ connecting: null })
      return
    }

    get().addEdge(normalized)
    set({ connecting: null })
  },

  deleteEdge: (id) => set((s) => ({ edges: s.edges.filter((e) => e.id !== id) })),

  // optional but nice: call this if you ever delete nodes, etc.
  pruneEdgesForNode: (nodeId) =>
    set((s) => ({
      edges: s.edges.filter((e) => e.from.nodeId !== nodeId && e.to.nodeId !== nodeId)
    }))
}))
