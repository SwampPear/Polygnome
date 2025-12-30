'use client'

import Dropdown, { type DropdownItem } from '@/components/ui/dropdown/Dropdown'
import { calcHeight, calcSideStripePath, calcTransform, calcWidth } from '@/lib/task/node'
import type { Node } from '@/lib/task/types'
import { useNodeInteractions } from '@/lib/task/useNodeInteractions'
import { useTaskEditorStore } from '@/store/taskEditor.store'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import styles from './TaskNode.module.css'

export const RULE = 20
export const OFFSET = 10
export const PAD = 4
const RADIUS = 4

const RESIZE_HIT_PX = 16
const TITLE_GAP_PX = 4

// connection ports
const PORT_R = 4
const PORT_HIT_R = 8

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

const BaseNode = (props: { node: Node; children?: React.ReactNode }) => {
  const { node } = props

  const editNode = useTaskEditorStore(
    (s) => (s as any).editNode as ((id: string, patch: any) => void) | undefined
  )

  const selectNode = useTaskEditorStore((s) => s.selectNode)

  // connect actions
  const startConnect = useTaskEditorStore((s) => s.startConnect)
  const cancelConnect = useTaskEditorStore((s) => s.cancelConnect)

  const transform = useMemo(() => calcTransform(RULE, OFFSET, PAD, node.bounds), [node.bounds])
  const wPx = useMemo(() => calcWidth(RULE, PAD, node.bounds), [node.bounds])
  const hPx = useMemo(() => calcHeight(RULE, PAD, node.bounds), [node.bounds])
  const stripePath = useMemo(() => calcSideStripePath(RULE, PAD, RADIUS, node.bounds), [node.bounds])

  const title = useMemo(() => getTitle(node), [node])

  const [editingTitle, setEditingTitle] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')

  useEffect(() => {
    if (!editingTitle) {
      setDraftTitle((node as any)?.title ?? '')
    }
  }, [node, editingTitle])

  const commitTitle = () => {
    //alert('commit')
    if (!editNode) throw new Error('useTaskEditorStore is missing editNode(id, patch)')
    setEditingTitle(false)
    //alert(draftTitle)
    editNode(node.id, { title: draftTitle })
    //setEditingTitle(false)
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

  const titleX = wPx / 2
  const titleY = hPx + TITLE_GAP_PX + 12

  const inputW = Math.max(80, wPx)
  const inputX = (wPx - inputW) / 2

  const beginEditTitle = (e: React.PointerEvent) => {
    e.stopPropagation()
    e.preventDefault()
    selectNode(node.id)

    setDraftTitle((node as any)?.title ?? '')
    setEditingTitle(true)
  }

  const titleFontSize = 12
  const titleHitWidth = Math.max(80, wPx)
  const titleHitHeight = 20
  const displayTitle = (editingTitle ? draftTitle : title) || 'Untitled'

  // connection ports (LOCAL px)
  const portY = hPx / 2
  const portLeftX = 0
  const portRightX = wPx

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

  return (
    <>
      <g transform={transform}>
        <g
          onPointerDown={interactions.handlers.onPointerDownMove}
          onPointerMove={interactions.handlers.onPointerMove}
          onPointerUp={interactions.handlers.onPointerUp}
          onPointerCancel={interactions.handlers.onPointerCancel}
          onContextMenu={interactions.handlers.onContextMenu}
          className={interactions.isSelected ? styles.nodeSelected : undefined}
          style={{ cursor: interactions.dragging ? 'grabbing' : 'grab', userSelect: 'none' }}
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

          {interactions.isSelected && (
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

          <g>{props.children}</g>

          {/* connection ports */}
          <g style={{ cursor: 'crosshair' }}>
            {showLeftPort && (
              <>
                {/* left hit */}
                <circle
                  data-port='1'
                  data-nodeid={node.id}
                  data-side='left'
                  cx={portLeftX}
                  cy={portY}
                  r={PORT_HIT_R}
                  fill='transparent'
                  pointerEvents='all'
                  onPointerDown={onPortPointerDown('left')}
                  onPointerCancel={onPortPointerCancel}
                />
                {/* left visible */}
                <circle
                  cx={portLeftX}
                  cy={portY}
                  r={PORT_R}
                  fill='rgba(255,255,255,.82)'
                  opacity={0.9}
                  pointerEvents='none'
                />
              </>
            )}

            {showRightPort && (
              <>
                {/* right hit */}
                <circle
                  data-port='1'
                  data-nodeid={node.id}
                  data-side='right'
                  cx={portRightX}
                  cy={portY}
                  r={PORT_HIT_R}
                  fill='transparent'
                  pointerEvents='all'
                  onPointerDown={onPortPointerDown('right')}
                  onPointerCancel={onPortPointerCancel}
                />
                {/* right visible */}
                <circle
                  cx={portRightX}
                  cy={portY}
                  r={PORT_R}
                  fill='rgba(255,255,255,.82)'
                  opacity={0.9}
                  pointerEvents='none'
                />
              </>
            )}
          </g>

          <rect
            x={wPx - RESIZE_HIT_PX}
            y={hPx - RESIZE_HIT_PX}
            width={RESIZE_HIT_PX}
            height={RESIZE_HIT_PX}
            fill='transparent'
            pointerEvents='all'
            style={{ cursor: 'nwse-resize' }}
            onPointerDown={interactions.handlers.onPointerDownResize}
          />
        </g>

        {!editingTitle && (
          <g transform={`translate(${titleX}, ${titleY})`} style={{ userSelect: 'none' }}>
            <rect
              x={-(titleHitWidth / 2)}
              y={-(titleHitHeight / 2)}
              width={titleHitWidth}
              height={titleHitHeight}
              fill='transparent'
              pointerEvents='all'
              style={{ cursor: 'text' }}
              onPointerDown={beginEditTitle}
            />

            <text
              x={0}
              y={0}
              textAnchor='middle'
              fontSize={titleFontSize}
              fontWeight={600}
              fill='rgba(255,255,255,.86)'
              pointerEvents='none'
              style={{ userSelect: 'none' }}
            >
              {displayTitle}
            </text>
          </g>
        )}

        {editingTitle && (
          <foreignObject x={inputX} y={hPx + TITLE_GAP_PX} width={inputW} height={24}>
            <input
              autoFocus
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTitle()
                if (e.key === 'Escape') cancelTitleEdit()
                e.stopPropagation()
              }}
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                height: '22px',
                padding: '0 8px',
                background: 'transparent',
                border: 'none',
                color: 'rgba(255,255,255,.92)',
                outline: 'none',
                fontSize: '12px',
                fontWeight: 600,
                boxSizing: 'border-box'
              }}
              placeholder='Untitled'
              spellCheck={false}
            />
          </foreignObject>
        )}
      </g>

      {interactions.menu.mounted &&
        interactions.menu.menuPos &&
        createPortal(
          <Dropdown<NodeMenuAction>
            open={interactions.menu.menuOpen}
            onOpenChange={interactions.menu.onOpenChange}
            items={NODE_MENU_ITEMS}
            onSelect={interactions.menu.onMenuSelect}
            side='right'
            align='start'
            sideOffset={6}
            trigger={
              <button
                type='button'
                className={styles.contextTrigger}
                style={{
                  position: 'fixed',
                  left: interactions.menu.menuPos.x,
                  top: interactions.menu.menuPos.y,
                  width: 1,
                  height: 1,
                  opacity: 0,
                  pointerEvents: 'none'
                }}
                tabIndex={-1}
              />
            }
          />,
          document.body
        )}
    </>
  )
}

export default BaseNode
