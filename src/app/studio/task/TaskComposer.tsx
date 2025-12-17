'use client'
import styles from './TaskComposer.module.css'
import NodeElement, { Edge, Node } from './TaskNode'

import { create } from 'zustand'

type GraphStore = {
  nodes: Node[]
  edges: Edge[]
  viewport: { x: number; y: number; zoom: number }

  setViewport: (v: Partial<GraphStore['viewport']>) => void
}

export const useGraphStore = create<GraphStore>((set) => ({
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

const TaskComposer = () => {
  const nodes = useGraphStore(s => s.nodes)
  const viewport = useGraphStore(s => s.viewport)

  return (
    <div className={styles.wrapper}>
      <svg className={styles.svg} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="10" cy="10" r="1.25" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dots)" />
        <g transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}>
          {nodes.map(node => <NodeElement key={node.id} node={node}/>)}
        </g>
      </svg>
    </div>
  )
}


export default TaskComposer