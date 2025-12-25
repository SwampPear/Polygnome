import { Edge, Node } from '@/lib/task/types'
import { create } from 'zustand'

type Viewport = { x: number, y: number, zoom: number }

// For task editor page.
type TaskEditorState = {
  nodes: Node[]
  edges: Edge[]
  viewport: Viewport
  setViewport: (next: Viewport | ((v: Viewport) => Viewport)) => void
}

export const useTaskEditorStore = create<TaskEditorState>((set) => ({
  nodes: [
    /*{
      id: "a",
      type: "input",
      bounds: {x: 14, y: 14, w: 4, h: 2}
    }*/
  ],
  edges: [],
  viewport: { x: 0, y: 0, zoom: 1 },

  setViewport: next =>
    set(s => ({
      viewport: typeof next === 'function' ? next(s.viewport) : next
    }))
}))