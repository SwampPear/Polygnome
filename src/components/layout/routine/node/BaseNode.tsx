'use client'

import { type DropdownItem } from '@/components/ui/dropdown/Dropdown'
import type { Node } from '@/lib/routine/types'
import { useNodeInteractions } from '@/lib/routine/useNodeInteractions'
import { useEffect, useState } from 'react'

import NodeContextMenu from './NodeContextMenu'
import NodePorts from './NodePorts'
import NodeTitle from './NodeTitle'
import styles from './RoutineNode.module.css'
import { OFFSET, PAD, PORT_HIT_R, PORT_R, RADIUS, RESIZE_HIT_PX, RULE } from './nodeLayout'
import { useNodeLayout } from './useNodeLayout'
import { useRoutineEditorActions } from './useRoutineEditorActions'

type NodeMenuAction = 'duplicate' | 'delete'

const NODE_MENU_ITEMS: DropdownItem<NodeMenuAction>[] = [
  { id: 'duplicate', label: 'Duplicate' },
  { id: 'delete', label: 'Delete' }
]

const getTitle = (node: Node) => {
  const v = (node as any)?.title
  return typeof v === 'string' && v.trim() ? v : 'Untitled'
}

export const getPrompt = (node: Node) => {
  const v = (node as any)?.data?.prompt
  return typeof v === 'string' ? v : ''
}

const BaseNode = ({
  node,
  children,
  showStripe = true,
  hasError = false
}: {
  node: Node
  children?: React.ReactNode
  showStripe?: boolean
  hasError?: boolean
}) => {
  const { editNode, selectNode, startConnect, cancelConnect } = useRoutineEditorActions()
  const layout = useNodeLayout(node)
  const title = getTitle(node)

  const [editingTitle, setEditingTitle] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')

  useEffect(() => {
    if (!editingTitle) {
      setDraftTitle((node as any)?.title ?? '')
    }
  }, [node, editingTitle])

  const commitTitle = () => {
    setEditingTitle(false)
    editNode(node.id, { title: draftTitle })
  }

  const cancelTitleEdit = () => {
    setDraftTitle((node as any)?.title ?? '')
    setEditingTitle(false)
  }

  const interactions = useNodeInteractions(node, {
    editingTitle,
    onDuplicate: (n) => {
      console.log('duplicate node', n.id)
    }
  })

  const displayTitle = (editingTitle ? draftTitle : title) || 'Untitled'

  // ✅ input: right only, output: left only, process: both
  const showLeftPort = node.type !== 'input'
  const showRightPort = node.type !== 'output'

  const startWorldForSide = (side: 'left' | 'right') => {
    const worldX =
      (node.bounds.x * RULE) - PAD + (side === 'left' ? 0 : (node.bounds.w * RULE) + (PAD * 2))
    const worldY =
      (node.bounds.y * RULE) - OFFSET - PAD + (node.bounds.h * RULE) / 2 + PAD
    return { x: worldX, y: worldY }
  }

  const onPortPointerDown =
    (side: 'left' | 'right') =>
    (e: React.PointerEvent<SVGCircleElement>) => {
      e.stopPropagation()
      e.preventDefault()

      // IMPORTANT: do NOT setPointerCapture here or the destination port may never receive pointerup
      selectNode(node.id)

      startConnect({
        pointerId: e.pointerId,
        fromNodeId: node.id,
        fromSide: side,
        startWorld: startWorldForSide(side)
      })
    }

  const onPortPointerCancel = (e: React.PointerEvent<SVGCircleElement>) => {
    e.stopPropagation()
    e.preventDefault()
    cancelConnect(e.pointerId)
  }

  const beginEditTitle = (e: React.PointerEvent) => {
    e.stopPropagation()
    e.preventDefault()
    selectNode(node.id)

    setDraftTitle((node as any)?.title ?? '')
    setEditingTitle(true)
  }

  const nodeClassName = [
    interactions.isSelected ? styles.nodeSelected : '',
    hasError ? styles.nodeInvalid : ''
  ]
    .filter(Boolean)
    .join(' ') || undefined

  return (
    <>
      <g transform={layout.transform}>
        <g
          onPointerDown={interactions.handlers.onPointerDownMove}
          onPointerMove={interactions.handlers.onPointerMove}
          onPointerUp={interactions.handlers.onPointerUp}
          onPointerCancel={interactions.handlers.onPointerCancel}
          onContextMenu={interactions.handlers.onContextMenu}
          className={nodeClassName}
          style={{ cursor: interactions.dragging ? 'grabbing' : 'grab', userSelect: 'none' }}
        >
          <rect
            width={layout.wPx}
            height={layout.hPx}
            rx={RADIUS}
            ry={RADIUS}
            fill='rgba(30,30,30,.875)'
            className={styles.processBG}
          />

          {showStripe && <path d={layout.stripePath} fill='rgb(68, 68, 68)' />}

          {interactions.isSelected && (
            <rect
              width={layout.wPx}
              height={layout.hPx}
              rx={RADIUS}
              ry={RADIUS}
              fill='transparent'
              className={styles.nodeSelectionOutline}
              pointerEvents='none'
            />
          )}

          {hasError && (
            <rect
              width={layout.wPx}
              height={layout.hPx}
              rx={RADIUS}
              ry={RADIUS}
              fill='transparent'
              className={styles.nodeErrorOutline}
              pointerEvents='none'
            />
          )}

          <g>{children}</g>

          <NodePorts
            nodeId={node.id}
            portY={layout.ports.y}
            portLeftX={layout.ports.leftX}
            portRightX={layout.ports.rightX}
            showLeftPort={showLeftPort}
            showRightPort={showRightPort}
            portRadius={PORT_R}
            portHitRadius={PORT_HIT_R}
            onPointerDown={onPortPointerDown}
            onPointerCancel={onPortPointerCancel}
          />

          <rect
            x={layout.wPx - RESIZE_HIT_PX}
            y={layout.hPx - RESIZE_HIT_PX}
            width={RESIZE_HIT_PX}
            height={RESIZE_HIT_PX}
            fill='transparent'
            pointerEvents='all'
            style={{ cursor: 'nwse-resize' }}
            onPointerDown={interactions.handlers.onPointerDownResize}
          />
        </g>

        <NodeTitle
          editing={editingTitle}
          displayTitle={displayTitle}
          draftTitle={draftTitle}
          layout={layout.title}
          onBeginEdit={beginEditTitle}
          onCommit={commitTitle}
          onCancel={cancelTitleEdit}
          onDraftChange={setDraftTitle}
        />
      </g>

      <NodeContextMenu<NodeMenuAction> menu={interactions.menu} items={NODE_MENU_ITEMS} />
    </>
  )
}

export { OFFSET, PAD, RULE }

export default BaseNode
