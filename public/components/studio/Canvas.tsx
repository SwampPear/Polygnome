'use client'
import styles from './Canvas.module.css'

import { create } from 'zustand'

interface BoundingRect {
  x: number
  y: number
  w: number
  h: number
}

interface Node {
  id: string
  type: string
  boundingRect: BoundingRect
}

interface Edge {
  a: Node
  b: Node
}

type GraphStore = {
  nodes: Node[]
  edges: Record<number, Edge>
  viewport: { x: number; y: number; zoom: number }

  setViewport: (v: Partial<GraphStore['viewport']>) => void
}

export const useGraphStore = create<GraphStore>((set) => ({
  nodes: [
    {
      id: "a",
      type: "process",
      boundingRect: {x:300, y: 300, w: 250, h: 150}
    }
  ],
  edges: {},
  viewport: { x: 0, y: 0, zoom: 1 },

  setViewport: (v) =>
    set(state => ({
      viewport: { ...state.viewport, ...v }
    }))
}))

interface ICanvasNodeProps {
  node: Node
}

const CanvasNode = (props: ICanvasNodeProps) => {
  switch (props.node.type) {
  case ("process"):
    return (
      <g key={props.node.id} transform={`translate(${props.node.boundingRect.x}, ${props.node.boundingRect.y})`}>
        <rect
          width={props.node.boundingRect.w}
          height={props.node.boundingRect.h}
          rx=".3rem"
          fill='rgba(30,30,30,.875)'
          className={styles.processBG}
        />
      </g>
    )
  }

  return (
    <g key={props.node.id} transform={`translate(${props.node.boundingRect.x}, ${props.node.boundingRect.y})`}>
      <rect
        width={props.node.boundingRect.w}
        height={props.node.boundingRect.h}
        rx='12'
        fill='#EC9472'
      />
      <text
        x={props.node.boundingRect.w / 2}
        y={props.node.boundingRect.h / 2}
        dominantBaseline='middle'
        textAnchor='middle'
        fill='#fff'
      >
        a
      </text>
    </g>
  )
}

const Canvas = () => {
  const nodes = useGraphStore(s => s.nodes)
  const viewport = useGraphStore(s => s.viewport)

  return (
    <div className={styles.wrapper}>
      <svg className={styles.svg} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="14" cy="14" r="1.25" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dots)" />
        <g transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}>
          {nodes.map(node => <CanvasNode key={node.id} node={node}/>)}
        </g>
      </svg>
    </div>
  )
}


export default Canvas