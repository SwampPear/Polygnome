'use client'

import type { Bounds, Node } from '@/lib/task/types'
import { useTaskEditorStore } from '@/store/taskEditor.store'
import { useMemo, useState } from 'react'
import styles from './TaskInterface.module.css'

const RULE = 20
const OFFSET = 10
const PAD = 4
const RADIUS = 4

const RESIZE_HIT_PX = 16

const calcTransform = (rule: number, offset: number, pad: number, bounds: Bounds) => {
  const x = (bounds.x * rule) - pad
  const y = (bounds.y * rule) - offset - pad
  return `translate(${x}, ${y})`
}

const calcWidth = (rule: number, pad: number, bounds: Bounds) => (bounds.w * rule) + (pad * 2)
const calcHeight = (rule: number, pad: number, bounds: Bounds) => (bounds.h * rule) + (pad * 2)

const calcSideStripePath = (rule: number, pad: number, r: number, bounds: Bounds) => {
  const h = calcHeight(rule, pad, bounds)
  return `M 0 ${r} Q 0 0 ${r} 0 H ${r} V ${h} Q 0 ${h} 0 ${h - r} H 0 Z`
}

type PointerState = {
  pointerId: number
  sx: number
  sy: number
  startBounds: Bounds
}

const BaseNode = (props: { node: Node, children?: React.ReactNode }) => {
  const { node } = props

  const viewport = useTaskEditorStore(s => s.viewport)
  const moveNode = useTaskEditorStore(s => s.moveNode)
  const resizeNode = useTaskEditorStore(s => s.resizeNode)

  const selectedNodeId = useTaskEditorStore(s => s.selectedNodeId)
  const selectNode = useTaskEditorStore(s => s.selectNode)

  const isSelected = selectedNodeId === node.id

  const [drag, setDrag] = useState<PointerState | null>(null)
  const [resize, setResize] = useState<PointerState | null>(null)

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

  const onPointerDownMove = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation()
    if (e.button !== 0) return

    selectNode(node.id)
    e.currentTarget.setPointerCapture(e.pointerId)

    setDrag({
      pointerId: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      startBounds: node.bounds
    })
  }

  const onPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    // MOVE
    if (drag) {
      if (e.pointerId !== drag.pointerId) return
      e.stopPropagation()

      const dxScreen = e.clientX - drag.sx
      const dyScreen = e.clientY - drag.sy

      const dxWorldPx = dxScreen / viewport.zoom
      const dyWorldPx = dyScreen / viewport.zoom

      const dxGrid = Math.round(dxWorldPx / RULE)
      const dyGrid = Math.round(dyWorldPx / RULE)

      const nextX = drag.startBounds.x + dxGrid
      const nextY = drag.startBounds.y + dyGrid

      moveNode(node.id, nextX - node.bounds.x, nextY - node.bounds.y)
      return
    }

    // RESIZE
    if (resize) {
      if (e.pointerId !== resize.pointerId) return
      e.stopPropagation()

      const dxScreen = e.clientX - resize.sx
      const dyScreen = e.clientY - resize.sy

      const dxWorldPx = dxScreen / viewport.zoom
      const dyWorldPx = dyScreen / viewport.zoom

      const dwGrid = Math.round(dxWorldPx / RULE)
      const dhGrid = Math.round(dyWorldPx / RULE)

      const nextW = resize.startBounds.w + dwGrid
      const nextH = resize.startBounds.h + dhGrid

      resizeNode(node.id, nextW - node.bounds.w, nextH - node.bounds.h)
    }
  }

  const endPointer = (e: React.PointerEvent<SVGGElement>) => {
    if (drag && e.pointerId === drag.pointerId) {
      e.stopPropagation()
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {}
      setDrag(null)
    }

    if (resize && e.pointerId === resize.pointerId) {
      e.stopPropagation()
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {}
      setResize(null)
    }
  }

  const onPointerDownResize = (e: React.PointerEvent<SVGRectElement>) => {
    e.stopPropagation()
    if (e.button !== 0) return

    selectNode(node.id)
    e.currentTarget.setPointerCapture(e.pointerId)

    setResize({
      pointerId: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      startBounds: node.bounds
    })
  }

  return (
    <g
      transform={transform}
      onPointerDown={onPointerDownMove}
      onPointerMove={onPointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      className={isSelected ? styles.nodeSelected : undefined}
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

      {/* selection outline overlay */}
      {isSelected && (
        <rect
          width={wPx}
          height={hPx}
          rx={RADIUS}
          ry={RADIUS}
          fill='transparent'
          className={styles.nodeSelectionOutline}
          pointerEvents='none'
        />
      )}
      
      {props.children}

      {/* Invisible resize hit-area (only bottom-right corner) */}
      <rect
        x={wPx - RESIZE_HIT_PX}
        y={hPx - RESIZE_HIT_PX}
        width={RESIZE_HIT_PX}
        height={RESIZE_HIT_PX}
        fill='transparent'
        pointerEvents='all'
        style={{ cursor: 'nwse-resize' }}
        onPointerDown={onPointerDownResize}
      />
    </g>
  )
}

const TaskNode = ({ node }: { node: Node }) => {
  switch (node.type) {
    case 'input':
    case 'process':
    case 'output':
      return <BaseNode node={node} />
    default:
      return null
  }
}

export default TaskNode
