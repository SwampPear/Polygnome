import { Edge, Node } from '@/lib/task/types'
import { create } from 'zustand'

// For task editor page.
type TaskEditorState = {
  nodes: Node[]
  edges: Edge[]
  viewport: { x: number; y: number; zoom: number }
  setViewport: (v: Partial<TaskEditorState['viewport']>) => void
}

export const useTaskEditorStore = create<TaskEditorState>((set) => ({
  nodes: [
    {
      id: "a",
      type: "input",
      bounds: {x: 14, y: 14, w: 4, h: 2}
    }
  ],
  edges: [],
  viewport: { x: 0, y: 0, zoom: 1 },

  setViewport: (v) =>
    set(state => ({
      viewport: { ...state.viewport, ...v }
    }))
}))