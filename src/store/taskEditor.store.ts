import { create } from 'zustand'

export type Bounds = {
  x: number
  y: number
  w: number
  h: number
}

export type NodeType = 'input' | 'process' | 'output'

export interface Node {
  id: string
  type: NodeType
  bounds: Bounds
}

export interface Edge {
  a: Node
  b: Node
}

export type Viewport = {
  x: number
  y: number
  zoom: number
}

type TaskEditorState = {
  nodes: Node[]
  edges: Edge[]
  viewport: Viewport
  selectedNodeId: string | null

  setViewport: (next: Viewport | ((v: Viewport) => Viewport)) => void

  addNode: (opts?: {
    type?: NodeType
    bounds?: Partial<Bounds>
    at?: { x: number, y: number } // world coords, convenience
  }) => void
  moveNode: (id: string, dx: number, dy: number) => void
  resizeNode: (id: string, dw: number, dh: number) => void

  deleteNode: (id: string) => void

  selectNode: (id: string | null) => void
  clearSelection: () => void
}

const newId = () => crypto.randomUUID()

export const useTaskEditorStore = create<TaskEditorState>(set => ({
  nodes: [],
  edges: [],
  viewport: { x: 0, y: 0, zoom: 1 },
  selectedNodeId: null,

  setViewport: next =>
    set(s => ({
      viewport: typeof next === 'function' ? next(s.viewport) : next
    })),

  addNode: opts =>
    set(s => {
      const w = opts?.bounds?.w ?? 220
      const h = opts?.bounds?.h ?? 120

      const x = opts?.at?.x ?? opts?.bounds?.x ?? 200
      const y = opts?.at?.y ?? opts?.bounds?.y ?? 200

      const node: Node = {
        id: newId(),
        type: opts?.type ?? 'process',
        bounds: { x, y, w, h }
      }

      return { nodes: [...s.nodes, node] }
    }),

  moveNode: (id, dx, dy) =>
    set(s => ({
      nodes: s.nodes.map(n =>
        n.id === id
          ? { ...n, bounds: { ...n.bounds, x: n.bounds.x + dx, y: n.bounds.y + dy } }
          : n
      )
    })),

  resizeNode: (id, dw, dh) =>
    set(s => ({
      nodes: s.nodes.map(n => {
        if (n.id !== id) return n

        const minW = 4
        const minH = 4

        const nextW = Math.max(minW, n.bounds.w + dw)
        const nextH = Math.max(minH, n.bounds.h + dh)

        return {
          ...n,
          bounds: { ...n.bounds, w: nextW, h: nextH }
        }
      })
    })),

  deleteNode: (id) =>
    set(s => {
      const nextNodes = s.nodes.filter(n => n.id !== id)

      // remove edges connected to this node
      const nextEdges = s.edges.filter(e => e.a.id !== id && e.b.id !== id)

      const nextSelectedNodeId = s.selectedNodeId === id ? null : s.selectedNodeId

      return {
        nodes: nextNodes,
        edges: nextEdges,
        selectedNodeId: nextSelectedNodeId
      }
    }),

  selectNode: (id) => set({ selectedNodeId: id }),
  clearSelection: () => set({ selectedNodeId: null })
}))
