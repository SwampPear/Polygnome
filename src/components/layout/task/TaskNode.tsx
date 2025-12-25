'use client'

import type { Bounds, Node } from '@/lib/task/types'
import { useTaskEditorStore } from '@/store/taskEditor.store'
import { useMemo, useState } from 'react'
import styles from './TaskInterface.module.css'

const RULE = 20
const OFFSET = 10
const PAD = 4
const RADIUS = 4

// Calculates transform of a node object.
const calcTransform = (rule: number, offset: number, pad: number, bounds: Bounds) => {
  const x = (bounds.x * rule) - pad
  const y = (bounds.y * rule) - offset - pad
  return `translate(${x}, ${y})`
}

// Calculates width of a node object.
const calcWidth = (rule: number, pad: number, bounds: Bounds) => (bounds.w * rule) + (pad * 2)

// Calculates height of a node object.
const calcHeight = (rule: number, pad: number, bounds: Bounds) => (bounds.h * rule) + (pad * 2)

// Calculates path for side stripe on node object
const calcSideStripePath = (rule: number, pad: number, r: number, bounds: Bounds) => {
  const h = calcHeight(rule, pad, bounds)
  return `M 0 ${r} Q 0 0 ${r} 0 H ${r} V ${h} Q 0 ${h} 0 ${h - r} H 0 Z`
}

type DragState = {
  pointerId: number
  sx: number
  sy: number
  startBounds: Bounds
}

const BaseNode = (props: {
  node: Node
  children?: React.ReactNode
}) => {
  const { node } = props

  const viewport = useTaskEditorStore(s => s.viewport)
  const moveNode = useTaskEditorStore(s => s.moveNode)

  const [drag, setDrag] = useState<DragState | null>(null)

  const transform = useMemo(
    () => calcTransform(RULE, OFFSET, PAD, node.bounds),
    [node.bounds]
  )

  const wPx = useMemo(
    () => calcWidth(RULE, PAD, node.bounds),
    [node.bounds]
  )

  const hPx = useMemo(
    () => calcHeight(RULE, PAD, node.bounds),
    [node.bounds]
  )

  const stripePath = useMemo(
    () => calcSideStripePath(RULE, PAD, RADIUS, node.bounds),
    [node.bounds]
  )

  const onPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation()
    if (e.button !== 0) return

    e.currentTarget.setPointerCapture(e.pointerId)

    setDrag({
      pointerId: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      startBounds: node.bounds
    })
  }

  const onPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!drag) return
    if (e.pointerId !== drag.pointerId) return
    e.stopPropagation()

    const dxScreen = e.clientX - drag.sx
    const dyScreen = e.clientY - drag.sy

    // screen px -> world px (undo zoom)
    const dxWorldPx = dxScreen / viewport.zoom
    const dyWorldPx = dyScreen / viewport.zoom

    // world px -> grid units (undo rule)
    const dxGrid = Math.round(dxWorldPx / RULE)
    const dyGrid = Math.round(dyWorldPx / RULE)

    const nextX = drag.startBounds.x + dxGrid
    const nextY = drag.startBounds.y + dyGrid

    moveNode(node.id, nextX - node.bounds.x, nextY - node.bounds.y)
  }

  const endDrag = (e: React.PointerEvent<SVGGElement>) => {
    if (!drag) return
    if (e.pointerId !== drag.pointerId) return
    e.stopPropagation()

    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {}

    setDrag(null)
  }

  return (
    <g
      transform={transform}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      style={{ cursor: drag ? 'grabbing' : 'grab' }}
    >
      <rect
        width={wPx}
        height={hPx}
        rx={RADIUS}
        ry={RADIUS}
        fill='rgba(30,30,30,.875)'
        className={styles.processBG}
      />
      <path d={stripePath} fill='rgb(68, 68, 68)' />
      {props.children}
    </g>
  )
}

const TaskNode = ({ node }: { node: Node }) => {
  switch (node.type) {
    case 'input':
      return <BaseNode node={node} />
    case 'process':
      return <BaseNode node={node} />
    case 'output':
      return <BaseNode node={node} />
    default:
      return null
  }
}

export default TaskNode
