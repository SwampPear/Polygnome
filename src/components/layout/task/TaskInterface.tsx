'use client'

import { useTaskEditorStore } from '@/store/taskEditor.store'
import { useEffect, useMemo, useRef, useState } from 'react'
import styles from './TaskInterface.module.css'
import NodeElement from './TaskNode'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

// World bounds in "canvas units"
const WORLD = {
  minX: 0,
  minY: 0,
  width: 4000,
  height: 3000
}

const ZOOM = {
  min: 0.5,
  max: 2.5
}

const TaskInterface = () => {
  const nodes = useTaskEditorStore(s => s.nodes)
  const viewport = useTaskEditorStore(s => s.viewport)
  const setViewport = useTaskEditorStore(s => s.setViewport)

  const svgRef = useRef<SVGSVGElement | null>(null)
  const [drag, setDrag] = useState<null | { px: number, py: number, startX: number, startY: number }>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })

  // Track svg size so clamps are correct
  useEffect(() => {
    if (!svgRef.current) return
    const el = svgRef.current

    const update = () => {
      const r = el.getBoundingClientRect()
      setSize({ w: r.width, h: r.height })
    }

    update()

    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const clampViewport = useMemo(() => {
    return (x: number, y: number, zoom: number) => {
      // visible area in world units
      const viewW = size.w / zoom
      const viewH = size.h / zoom

      // if viewport bigger than world, center the world
      const worldW = WORLD.width
      const worldH = WORLD.height

      const minTx = viewW >= worldW ? (size.w - worldW * zoom) / 2 : size.w - (WORLD.minX + worldW) * zoom
      const maxTx = viewW >= worldW ? (size.w - worldW * zoom) / 2 : -WORLD.minX * zoom

      const minTy = viewH >= worldH ? (size.h - worldH * zoom) / 2 : size.h - (WORLD.minY + worldH) * zoom
      const maxTy = viewH >= worldH ? (size.h - worldH * zoom) / 2 : -WORLD.minY * zoom

      return {
        x: clamp(x, minTx, maxTx),
        y: clamp(y, minTy, maxTy),
        zoom
      }
    }
  }, [size.w, size.h])

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)

    setDrag({
      px: e.clientX,
      py: e.clientY,
      startX: viewport.x,
      startY: viewport.y
    })
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag) return
    const dx = e.clientX - drag.px
    const dy = e.clientY - drag.py

    setViewport(v => {
      const next = clampViewport(drag.startX + dx, drag.startY + dy, v.zoom)
      return { ...v, ...next }
    })
  }

  const onPointerUp = (e: React.PointerEvent) => {
    if (!drag) return
    try {
      ;(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId)
    } catch {}
    setDrag(null)
  }

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    if (!svgRef.current) return

    const rect = svgRef.current.getBoundingClientRect()
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top

    const direction = e.deltaY > 0 ? 0.9 : 1.1
    const nextZoom = clamp(viewport.zoom * direction, ZOOM.min, ZOOM.max)

    // world point under cursor before zoom
    const wx = (mx - viewport.x) / viewport.zoom
    const wy = (my - viewport.y) / viewport.zoom

    // new translate to keep cursor anchored
    const nextX = mx - wx * nextZoom
    const nextY = my - wy * nextZoom

    const next = clampViewport(nextX, nextY, nextZoom)

    setViewport(v => ({
      ...v,
      ...next
    }))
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
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
      >
        <defs>
          <pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="10" cy="10" r="1.25" />
          </pattern>
        </defs>

        <g transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}>
          {/* background fills the bounded world and scales with zoom */}
          <rect
            x={WORLD.minX}
            y={WORLD.minY}
            width={WORLD.width}
            height={WORLD.height}
            fill="url(#dots)"
          />

          {nodes.map(node => <NodeElement key={node.id} node={node} />)}
        </g>
      </svg>
    </div>
  )
}

export default TaskInterface
