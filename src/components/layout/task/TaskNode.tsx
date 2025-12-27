'use client'

import Dropdown, { type DropdownItem } from '@/components/ui/dropdown/Dropdown'
import { calcHeight, calcSideStripePath, calcTransform, calcWidth } from '@/lib/task/node'
import type { Bounds, Node } from '@/lib/task/types'
import { useNodeInteractions } from '@/lib/task/useNodeInteractions'
import { useTaskEditorStore } from '@/store/taskEditor.store'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import styles from './TaskInterface.module.css'

const RULE = 20
const OFFSET = 10
const PAD = 4
const RADIUS = 4

const RESIZE_HIT_PX = 16
const TITLE_GAP_PX = 4

// new: connection ports
const PORT_R = 6
const PORT_HIT_R = 12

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

const getTitle = (node: Node) => {
  const v = (node as any)?.title
  return typeof v === 'string' && v.trim() ? v : 'Untitled'
}

const getPrompt = (node: Node) => {
  const v = (node as any)?.data?.prompt
  return typeof v === 'string' ? v : ''
}

// Wraps text into lines that fit maxWidthPx (approx by measuring actual SVG text length).
// Returns up to maxLines lines; last line is ellipsized if needed.
const wrapSvgText = (opts: {
  text: string
  measure: (s: string) => number
  maxWidthPx: number
  maxLines: number
}) => {
  const { text, measure, maxWidthPx, maxLines } = opts
  const raw = (text ?? '').trim()
  if (!raw) return []

  const words = raw.split(/\s+/g)
  const lines: string[] = []
  let line = ''

  const pushLine = (s: string) => {
    if (s.trim()) lines.push(s.trim())
  }

  for (let i = 0; i < words.length; i++) {
    const w = words[i]
    const next = line ? `${line} ${w}` : w

    if (measure(next) <= maxWidthPx) {
      line = next
      continue
    }

    // current line is full, commit it
    pushLine(line)
    line = w

    // stop early if we hit maxLines
    if (lines.length >= maxLines) break
  }

  if (lines.length < maxLines) pushLine(line)

  // clamp to maxLines + ellipsize last line if still too wide
  const clamped = lines.slice(0, maxLines)
  if (clamped.length === 0) return clamped

  const lastIdx = clamped.length - 1
  let last = clamped[lastIdx]

  if (measure(last) > maxWidthPx) {
    const ell = '…'
    while (last.length > 0 && measure(last + ell) > maxWidthPx) {
      last = last.slice(0, -1)
    }
    clamped[lastIdx] = last ? `${last}${ell}` : ell
  }

  return clamped
}

const BaseNode = (props: { node: Node; children?: React.ReactNode }) => {
  const { node } = props

  const editNode = useTaskEditorStore(
    (s) => (s as any).editNode as ((id: string, patch: any) => void) | undefined
  )

  const selectNode = useTaskEditorStore((s) => s.selectNode)

  // new: connect actions
  const startConnect = useTaskEditorStore((s) => s.startConnect)
  const finishConnect = useTaskEditorStore((s) => s.finishConnect)
  const cancelConnect = useTaskEditorStore((s) => s.cancelConnect)

  const transform = useMemo(() => calcTransform(RULE, OFFSET, PAD, node.bounds), [node.bounds])
  const wPx = useMemo(() => calcWidth(RULE, PAD, node.bounds), [node.bounds])
  const hPx = useMemo(() => calcHeight(RULE, PAD, node.bounds), [node.bounds])
  const stripePath = useMemo(() => calcSideStripePath(RULE, PAD, RADIUS, node.bounds), [node.bounds])

  const title = useMemo(() => getTitle(node), [node])

  // inline title editing
  const [editingTitle, setEditingTitle] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')

  useEffect(() => {
    if (!editingTitle) setDraftTitle((node as any)?.title ?? '')
  }, [node, editingTitle])

  const commitTitle = () => {
    if (!editNode) throw new Error('useTaskEditorStore is missing editNode(id, patch)')
    editNode(node.id, { title: draftTitle })
    setEditingTitle(false)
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

  // centered title under node
  const titleX = wPx / 2
  const titleY = hPx + TITLE_GAP_PX + 12

  // input placement (centered, under node)
  const inputW = Math.max(80, wPx)
  const inputX = (wPx - inputW) / 2

  const beginEditTitle = (e: React.PointerEvent) => {
    e.stopPropagation()
    e.preventDefault()
    selectNode(node.id)

    setDraftTitle((node as any)?.title ?? '')
    setEditingTitle(true)
  }

  // --- TITLE WRAP + TIGHT HITBOX ---
  const titleTextRef = useRef<SVGTextElement | null>(null)
  const [titleLines, setTitleLines] = useState<string[]>([])
  const [titleBox, setTitleBox] = useState<{ w: number; h: number } | null>(null)

  const titleFontSize = 12
  const titleLineHeight = 14
  const titleMaxWidth = Math.max(20, wPx - 12) // keep title within node width
  const titleMaxLines = 2

  useEffect(() => {
    if (editingTitle) return
    const el = titleTextRef.current
    if (!el) return

    const measure = (s: string) => {
      try {
        const prev = el.textContent ?? ''
        el.textContent = s
        const len = el.getComputedTextLength()
        el.textContent = prev
        return len
      } catch {
        return s.length * 7
      }
    }

    const lines = wrapSvgText({
      text: title,
      measure,
      maxWidthPx: titleMaxWidth,
      maxLines: titleMaxLines
    })

    setTitleLines(lines.length ? lines : ['Untitled'])

    const longest = (lines.length ? lines : ['Untitled']).reduce(
      (a, b) => (measure(a) > measure(b) ? a : b),
      ''
    )
    const w = Math.min(titleMaxWidth, measure(longest))
    const h = (lines.length ? lines.length : 1) * titleLineHeight
    setTitleBox({ w, h })
  }, [title, wPx, editingTitle, titleMaxWidth])

  // ---- connection ports (in LOCAL px space) ----
  const portY = hPx / 2
  const portLeftX = 0
  const portRightX = wPx

  const onPortPointerDown =
    (side: 'left' | 'right') =>
    (e: React.PointerEvent<SVGCircleElement>) => {
      e.stopPropagation()
      e.preventDefault()

      // capture so we always get a pointercancel if the pointer is interrupted
      ;(e.currentTarget as SVGCircleElement).setPointerCapture?.(e.pointerId)

      selectNode(node.id)

      // start preview at the port center IN WORLD px:
      // node group is transformed by calcTransform. We can reconstruct world px of port center:
      // world px = (bounds in grid -> rule) with the same offsets/pad math the transform uses.
      // We avoid parsing transform string by recomputing directly from bounds.
      const worldX =
        (node.bounds.x * RULE) - PAD + (side === 'left' ? 0 : (node.bounds.w * RULE) + (PAD * 2))
      const worldY =
        (node.bounds.y * RULE) - OFFSET - PAD + (node.bounds.h * RULE) / 2 + PAD

      startConnect({
        pointerId: e.pointerId,
        fromNodeId: node.id,
        fromSide: side,
        startWorld: { x: worldX, y: worldY }
      })
    }

  const onPortPointerUp =
    (side: 'left' | 'right') =>
    (e: React.PointerEvent<SVGCircleElement>) => {
      e.stopPropagation()
      e.preventDefault()
      finishConnect({ pointerId: e.pointerId, toNodeId: node.id, toSide: side })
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

          {/* connection ports (hit circle + visible circle) */}
          <g style={{ cursor: 'crosshair' }}>
            {/* left */}
            <circle
              cx={portLeftX}
              cy={portY}
              r={PORT_HIT_R}
              fill='transparent'
              pointerEvents='all'
              onPointerDown={onPortPointerDown('left')}
              onPointerUp={onPortPointerUp('left')}
              onPointerCancel={onPortPointerCancel}
            />
            <circle
              cx={portLeftX}
              cy={portY}
              r={PORT_R}
              fill='rgba(255,255,255,.82)'
              opacity={0.9}
              pointerEvents='none'
            />

            {/* right */}
            <circle
              cx={portRightX}
              cy={portY}
              r={PORT_HIT_R}
              fill='transparent'
              pointerEvents='all'
              onPointerDown={onPortPointerDown('right')}
              onPointerUp={onPortPointerUp('right')}
              onPointerCancel={onPortPointerCancel}
            />
            <circle
              cx={portRightX}
              cy={portY}
              r={PORT_R}
              fill='rgba(255,255,255,.82)'
              opacity={0.9}
              pointerEvents='none'
            />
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

        {/* title (always fits within node width, wraps, tight hitbox, not selectable) */}
        {!editingTitle && (
          <g transform={`translate(${titleX}, ${titleY})`} style={{ userSelect: 'none' }}>
            {titleBox && (
              <rect
                x={-(titleBox.w / 2) - 6}
                y={-titleBox.h + 2}
                width={titleBox.w + 12}
                height={titleBox.h + 8}
                fill='transparent'
                pointerEvents='all'
                style={{ cursor: 'text' }}
                onPointerDown={beginEditTitle}
              />
            )}

            <text
              ref={titleTextRef}
              x={0}
              y={0}
              textAnchor='middle'
              fontSize={titleFontSize}
              fontWeight={600}
              fill='rgba(255,255,255,.86)'
              pointerEvents='none'
              style={{ userSelect: 'none' }}
            >
              {titleLines.map((line, i) => (
                <tspan key={i} x={0} dy={i === 0 ? 0 : titleLineHeight}>
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        )}

        {/* inline editor */}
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
                style={{ left: interactions.menu.menuPos.x, top: interactions.menu.menuPos.y }}
                tabIndex={-1}
              />
            }
          />,
          document.body
        )}
    </>
  )
}

// ...rest of your file unchanged

const InputNode = ({ node }: { node: Node }) => {
  return (
    <BaseNode node={node}>
      <foreignObject
        x={PAD + 10}
        y={PAD + 10}
        width={Math.max(0, (node.bounds.w * RULE) - 20)}
        height={Math.max(0, (node.bounds.h * RULE) - 20)}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            fontSize: '11px',
            lineHeight: '14px',
            color: 'rgba(255,255,255,.68)',
            userSelect: 'none',
            pointerEvents: 'none',
            overflow: 'hidden',
            wordBreak: 'break-word',
            whiteSpace: 'normal'
          }}
        >
          Input
        </div>
      </foreignObject>
    </BaseNode>
  )
}

const PromptNode = ({ node }: { node: Node }) => {
  const prompt = getPrompt(node)
  const text = prompt ? prompt : 'No prompt'
  return (
    <BaseNode node={node}>
      <foreignObject
        x={PAD + 10}
        y={PAD + 10}
        width={Math.max(0, (node.bounds.w * RULE) - 20)}
        height={Math.max(0, (node.bounds.h * RULE) - 20)}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            fontSize: '11px',
            lineHeight: '14px',
            color: 'rgba(255,255,255,.68)',
            userSelect: 'none',
            pointerEvents: 'none',
            overflow: 'hidden',
            wordBreak: 'break-word',
            whiteSpace: 'normal'
          }}
        >
          {text}
        </div>
      </foreignObject>
    </BaseNode>
  )
}

const OutputNode = ({ node }: { node: Node }) => {
  return (
    <BaseNode node={node}>
      <foreignObject
        x={PAD + 10}
        y={PAD + 10}
        width={Math.max(0, (node.bounds.w * RULE) - 20)}
        height={Math.max(0, (node.bounds.h * RULE) - 20)}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            fontSize: '11px',
            lineHeight: '14px',
            color: 'rgba(255,255,255,.68)',
            userSelect: 'none',
            pointerEvents: 'none',
            overflow: 'hidden',
            wordBreak: 'break-word',
            whiteSpace: 'normal'
          }}
        >
          Output
        </div>
      </foreignObject>
    </BaseNode>
  )
}

const TaskNode = ({ node }: { node: Node }) => {
  switch (node.type) {
    case 'input':
      return <InputNode node={node} />
    case 'prompt':
      return <PromptNode node={node} />
    case 'output':
      return <OutputNode node={node} />
    default:
      return null
  }
}

export default TaskNode
