'use client'

import Dropdown, { type DropdownItem } from '@/components/ui/dropdown/Dropdown'
import type { Bounds, Node } from '@/lib/task/types'
import { useTaskEditorStore } from '@/store/taskEditor.store'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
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

type ContextPos = {
  x: number
  y: number
}

type NodeMenuAction = 'duplicate' | 'delete'

const NODE_MENU_ITEMS: DropdownItem<NodeMenuAction>[] = [
  { id: 'duplicate', label: 'Duplicate' },
  { id: 'delete', label: 'Delete' }
]

const BaseNode = (props: { node: Node, children?: React.ReactNode }) => {
  const { node } = props

  const viewport = useTaskEditorStore(s => s.viewport)
  const moveNode = useTaskEditorStore(s => s.moveNode)
  const resizeNode = useTaskEditorStore(s => s.resizeNode)

  const selectedNodeId = useTaskEditorStore(s => s.selectedNodeId)
  const selectNode = useTaskEditorStore(s => s.selectNode)
  const clearSelection = useTaskEditorStore(s => s.clearSelection)

  // IMPORTANT: implement this in your store:
  // deleteNode: (id: string) => void
  const deleteNode = useTaskEditorStore(s => (s as any).deleteNode as ((id: string) => void) | undefined)

  const isSelected = selectedNodeId === node.id

  const [drag, setDrag] = useState<PointerState | null>(null)
  const [resize, setResize] = useState<PointerState | null>(null)

  const [menuOpen, setMenuOpen] = useState(false)
  const [menuPos, setMenuPos] = useState<ContextPos | null>(null)

  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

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

    setMenuOpen(false)
    setMenuPos(null)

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

    setMenuOpen(false)
    setMenuPos(null)

    selectNode(node.id)
    e.currentTarget.setPointerCapture(e.pointerId)

    setResize({
      pointerId: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      startBounds: node.bounds
    })
  }

  const onContextMenu = (e: React.MouseEvent<SVGGElement>) => {
    e.preventDefault()
    e.stopPropagation()

    selectNode(node.id)
    setMenuPos({ x: e.clientX, y: e.clientY })
    setMenuOpen(true)
  }

  const onMenuSelect = (id: NodeMenuAction) => {
    if (id === 'delete') {
      // close menu first (feels snappier)
      setMenuOpen(false)
      setMenuPos(null)

      // if your store doesn't yet have deleteNode, fail loudly in dev
      if (!deleteNode) {
        throw new Error('useTaskEditorStore is missing deleteNode(id: string)')
      }

      // delete + clear selection if it was selected
      deleteNode(node.id)
      if (selectedNodeId === node.id) clearSelection()
      return
    }

    // placeholders for later
    if (id === 'duplicate') {
      console.log('duplicate node', node.id)
    }
  }

  const onOpenChange = (open: boolean) => {
    setMenuOpen(open)
    if (!open) setMenuPos(null)
  }

  return (
    <>
      <g
        transform={transform}
        onPointerDown={onPointerDownMove}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onContextMenu={onContextMenu}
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

      {mounted && menuPos && createPortal(
        <Dropdown<NodeMenuAction>
          open={menuOpen}
          onOpenChange={onOpenChange}
          items={NODE_MENU_ITEMS}
          onSelect={onMenuSelect}
          side='right'
          align='start'
          sideOffset={6}
          trigger={
            <button
              type='button'
              className={styles.contextTrigger}
              style={{ left: menuPos.x, top: menuPos.y }}
              tabIndex={-1}
            />
          }
        />,
        document.body
      )}
    </>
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
