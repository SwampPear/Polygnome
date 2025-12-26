'use client'

import { useTaskEditorStore } from '@/store/taskEditor.store'
import { useEffect, useMemo, useRef, useState } from 'react'
import styles from './TaskInterface.module.css'
import TaskNode from './TaskNode'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

// Must match your TaskNode ruler system
const RULE = 20

// World bounds in grid units (not px)
const WORLD = {
  minX: 0,
  minY: 0,
  width: 200, // 200 * 20 = 4000px
  height: 150 // 150 * 20 = 3000px
}

const ZOOM = {
  min: 0.5,
  max: 2.5
}

type DragState = {
  pointerId: number
  px: number
  py: number
  startX: number
  startY: number
}

const TaskInterface = () => {
  const nodes = useTaskEditorStore(s => s.nodes)
  const viewport = useTaskEditorStore(s => s.viewport)
  const setViewport = useTaskEditorStore(s => s.setViewport)
  const clearSelection = useTaskEditorStore(s => s.clearSelection)

  const selectedNodeId = useTaskEditorStore(s => s.selectedNodeId)

  const svgRef = useRef<SVGSVGElement | null>(null)
  const [drag, setDrag] = useState<DragState | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })

  // Track svg size so clamps are correct
  useEffect(() => {
    const el = svgRef.current
    if (!el) return

    const update = () => {
      const r = el.getBoundingClientRect()
      setSize({ w: r.width, h: r.height })
    }

    update()

    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Prevent body/page from intercepting wheel over the canvas
  useEffect(() => {
    const el = svgRef.current
    if (!el) return

    const prevent = (e: WheelEvent) => e.preventDefault()
    el.addEventListener('wheel', prevent, { passive: false })
    return () => el.removeEventListener('wheel', prevent as any)
  }, [])

  const clampViewport = useMemo(() => {
    return (x: number, y: number, zoom: number) => {
      if (!size.w || !size.h) return { x, y, zoom }

      const worldWpx = WORLD.width * RULE
      const worldHpx = WORLD.height * RULE

      const viewWpx = size.w / zoom
      const viewHpx = size.h / zoom

      const minTx =
        viewWpx >= worldWpx
          ? (size.w - worldWpx * zoom) / 2
          : size.w - (WORLD.minX * RULE + worldWpx) * zoom

      const maxTx =
        viewWpx >= worldWpx
          ? (size.w - worldWpx * zoom) / 2
          : -(WORLD.minX * RULE) * zoom

      const minTy =
        viewHpx >= worldHpx
          ? (size.h - worldHpx * zoom) / 2
          : size.h - (WORLD.minY * RULE + worldHpx) * zoom

      const maxTy =
        viewHpx >= worldHpx
          ? (size.h - worldHpx * zoom) / 2
          : -(WORLD.minY * RULE) * zoom

      return {
        x: clamp(x, minTx, maxTx),
        y: clamp(y, minTy, maxTy),
        zoom
      }
    }
  }, [size.w, size.h])

  // Re-clamp whenever size changes
  useEffect(() => {
    if (!size.w || !size.h) return
    const next = clampViewport(viewport.x, viewport.y, viewport.zoom)
    setViewport(v => ({ ...v, ...next }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, size.h])

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return

    clearSelection()

    // Pan only if clicking background (rect) or empty svg
    const t = e.target as HTMLElement
    const isBackground = t.dataset?.bg === '1'
    const isSvg = e.target === e.currentTarget
    if (!isBackground && !isSvg) return

    e.currentTarget.setPointerCapture(e.pointerId)

    setDrag({
      pointerId: e.pointerId,
      px: e.clientX,
      py: e.clientY,
      startX: viewport.x,
      startY: viewport.y
    })
  }

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag) return
    if (e.pointerId !== drag.pointerId) return

    const dx = e.clientX - drag.px
    const dy = e.clientY - drag.py

    setViewport(v => {
      const next = clampViewport(drag.startX + dx, drag.startY + dy, v.zoom)
      return { ...v, ...next }
    })
  }

  const endDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag) return
    if (e.pointerId !== drag.pointerId) return

    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {}

    setDrag(null)
  }

  const onWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault()
    if (!svgRef.current) return
    if (!size.w || !size.h) return

    // Cmd (meta) => zoom
    if (e.metaKey) {
      const rect = svgRef.current.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top

      // smooth zoom factor (trackpad-friendly)
      const intensity = 0.0015
      const factor = Math.exp(-e.deltaY * intensity)

      const nextZoom = clamp(viewport.zoom * factor, ZOOM.min, ZOOM.max)
      if (nextZoom === viewport.zoom) return

      // World (px) under cursor before zoom
      const wx = (mx - viewport.x) / viewport.zoom
      const wy = (my - viewport.y) / viewport.zoom

      // Keep that world point under cursor after zoom
      const nextX = mx - wx * nextZoom
      const nextY = my - wy * nextZoom

      const next = clampViewport(nextX, nextY, nextZoom)
      setViewport(v => ({ ...v, ...next }))
      return
    }

    // Otherwise => pan
    // Shift => only pan left/right (x only)
    const panX = e.shiftKey ? e.deltaY : e.deltaX
    const panY = e.shiftKey ? 0 : e.deltaY

    // viewport x/y are screen-space px, so apply directly
    const next = clampViewport(viewport.x - panX, viewport.y - panY, viewport.zoom)

    setViewport(v => ({ ...v, ...next }))
  }

  return (
    <div className={styles.wrapper}>
      <svg
        ref={svgRef}
        className={styles.svg}
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={endDrag}
        onWheel={onWheel}
      >
        <defs>
          <pattern id="dots" width={RULE} height={RULE} patternUnits="userSpaceOnUse">
            <circle cx={RULE / 2} cy={RULE / 2} r={1.25} />
          </pattern>
        </defs>

        <g transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}>
          {/* Background MUST receive pointer events to allow panning */}
          <rect
            data-bg="1"
            x={WORLD.minX * RULE}
            y={WORLD.minY * RULE}
            width={WORLD.width * RULE}
            height={WORLD.height * RULE}
            fill="url(#dots)"
          />

          {nodes.map(node => (
            <TaskNode key={node.id} node={node} />
          ))}
        </g>
      </svg>

      {/* Right-side menu */}
      <div
        className={`${styles.sideMenu} ${selectedNodeId ? styles.sideMenuOpen : ''}`}
        aria-hidden={!selectedNodeId}
      >
        <div className={styles.sideMenuHeader}>
          <div className={styles.sideMenuTitle}>Node</div>
          <button className={styles.sideMenuClose} onClick={clearSelection}>
            ✕
          </button>
        </div>

        <div className={styles.sideMenuBody}>
          <div className={styles.kv}>
            <div className={styles.k}>Selected</div>
            <div className={styles.v}>{selectedNodeId}</div>
          </div>

          {/* drop your node editing UI here */}
        </div>
      </div>
    </div>
  )
}

export default TaskInterface
