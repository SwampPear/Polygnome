'use client'

import Dropdown, { type DropdownItem } from '@/components/ui/dropdown/Dropdown'
import { calcHeight, calcSideStripePath, calcTransform, calcWidth } from '@/lib/task/node'
import type { Bounds, Node } from '@/lib/task/types'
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

const BaseNode = (props: { node: Node, children?: React.ReactNode }) => {
  const { node } = props

  const viewport = useTaskEditorStore((s) => s.viewport)
  const moveNode = useTaskEditorStore((s) => s.moveNode)
  const resizeNode = useTaskEditorStore((s) => s.resizeNode)

  const selectedNodeId = useTaskEditorStore((s) => s.selectedNodeId)
  const selectNode = useTaskEditorStore((s) => s.selectNode)
  const clearSelection = useTaskEditorStore((s) => s.clearSelection)

  const editNode = useTaskEditorStore(
    (s) => (s as any).editNode as ((id: string, patch: any) => void) | undefined
  )

  const deleteNode = useTaskEditorStore(
    (s) => (s as any).deleteNode as ((id: string) => void) | undefined
  )

  const isSelected = selectedNodeId === node.id

  const [drag, setDrag] = useState<PointerState | null>(null)
  const [resize, setResize] = useState<PointerState | null>(null)

  const [menuOpen, setMenuOpen] = useState(false)
  const [menuPos, setMenuPos] = useState<ContextPos | null>(null)

  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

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

  const cancelTitle = () => {
    setDraftTitle((node as any)?.title ?? '')
    setEditingTitle(false)
  }

  const onPointerDownMove = (e: React.PointerEvent<SVGGElement>) => {
    if (editingTitle) return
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
    if (editingTitle) return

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
    if (editingTitle) return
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
    if (editingTitle) return
    e.preventDefault()
    e.stopPropagation()

    selectNode(node.id)
    setMenuPos({ x: e.clientX, y: e.clientY })
    setMenuOpen(true)
  }

  const onMenuSelect = (id: NodeMenuAction) => {
    if (id === 'delete') {
      setMenuOpen(false)
      setMenuPos(null)

      if (!deleteNode) throw new Error('useTaskEditorStore is missing deleteNode(id: string)')

      deleteNode(node.id)
      if (selectedNodeId === node.id) clearSelection()
      return
    }

    if (id === 'duplicate') {
      console.log('duplicate node', node.id)
    }
  }

  const onOpenChange = (open: boolean) => {
    setMenuOpen(open)
    if (!open) setMenuPos(null)
  }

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
  const [titleBox, setTitleBox] = useState<{ w: number, h: number } | null>(null)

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
        // temporarily set content to measure length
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

    // compute tight hitbox based on longest line
    const longest = (lines.length ? lines : ['Untitled']).reduce((a, b) => (measure(a) > measure(b) ? a : b), '')
    const w = Math.min(titleMaxWidth, measure(longest))
    const h = (lines.length ? lines.length : 1) * titleLineHeight
    setTitleBox({ w, h })
  }, [title, wPx, editingTitle, titleMaxWidth])

  return (
    <>
      <g transform={transform}>
        <g
          onPointerDown={onPointerDownMove}
          onPointerMove={onPointerMove}
          onPointerUp={endPointer}
          onPointerCancel={endPointer}
          onContextMenu={onContextMenu}
          className={isSelected ? styles.nodeSelected : undefined}
          style={{ cursor: drag ? 'grabbing' : 'grab', userSelect: 'none' }}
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

          <g>{props.children}</g>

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
                <tspan
                  key={i}
                  x={0}
                  dy={i === 0 ? 0 : titleLineHeight}
                >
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
                if (e.key === 'Escape') cancelTitle()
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

      {mounted && menuPos && createPortal(
        <Dropdown<NodeMenuAction>
          open={menuOpen}
          onOpenChange={onOpenChange}
          items={NODE_MENU_ITEMS}
          onSelect={onMenuSelect}
          side='right'
          align='start'
          sideOffset={6}
          trigger={(
            <button
              type='button'
              className={styles.contextTrigger}
              style={{ left: menuPos.x, top: menuPos.y }}
              tabIndex={-1}
            />
          )}
        />,
        document.body
      )}
    </>
  )
}

const InputNode = ({ node }: { node: Node }) => {
  return (
    <BaseNode node={node}>
      <foreignObject x={PAD + 10} y={PAD + 10} width={Math.max(0, (node.bounds.w * RULE) - 20)} height={Math.max(0, (node.bounds.h * RULE) - 20)}>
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
      <foreignObject x={PAD + 10} y={PAD + 10} width={Math.max(0, (node.bounds.w * RULE) - 20)} height={Math.max(0, (node.bounds.h * RULE) - 20)}>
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
      <foreignObject x={PAD + 10} y={PAD + 10} width={Math.max(0, (node.bounds.w * RULE) - 20)} height={Math.max(0, (node.bounds.h * RULE) - 20)}>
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
