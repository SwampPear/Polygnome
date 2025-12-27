'use client'

import { useTaskEditorStore } from '@/store/taskEditor.store'
import { useEffect, useMemo, useRef, useState } from 'react'
import PropertiesPanel from './PropertiesPanel'
import TaskEdges from './TaskEdges'
import styles from './TaskInterface.module.css'
import TaskNode from './node/TaskNode'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

const RULE = 20

const WORLD = {
  minX: 0,
  minY: 0,
  width: 200,
  height: 150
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
  const nodes = useTaskEditorStore((s) => s.nodes)
  const viewport = useTaskEditorStore((s) => s.viewport)
  const setViewport = useTaskEditorStore((s) => s.setViewport)
  const clearSelection = useTaskEditorStore((s) => s.clearSelection)

  // connecting support
  const connecting = useTaskEditorStore((s) => s.connecting)
  const updateConnectPreview = useTaskEditorStore(
    (s) =>
      (s as any).updateConnectPreview as
        | ((opts: { pointerId: number; world: { x: number; y: number } }) => void)
        | undefined
  )
  const cancelConnect = useTaskEditorStore(
    (s) => (s as any).cancelConnect as ((pointerId: number) => void) | undefined
  )
  const finishConnect = useTaskEditorStore(
    (s) =>
      (s as any).finishConnect as
        | ((opts: { pointerId: number; toNodeId: string; toSide: 'left' | 'right' }) => void)
        | undefined
  )

  const svgRef = useRef<SVGSVGElement | null>(null)
  const [drag, setDrag] = useState<DragState | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })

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

  useEffect(() => {
    if (!size.w || !size.h) return
    const next = clampViewport(viewport.x, viewport.y, viewport.zoom)
    setViewport((v) => ({ ...v, ...next }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, size.h])

  // screen -> WORLD px (the coordinate space *inside* the <g translate/scale>)
  const clientToWorldPx = (e: { clientX: number; clientY: number }) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    const sx = e.clientX - rect.left
    const sy = e.clientY - rect.top
    return {
      x: (sx - viewport.x) / viewport.zoom,
      y: (sy - viewport.y) / viewport.zoom
    }
  }

  // NEW: resolve drop target using elementFromPoint so implicit capture can't break us
  const resolvePortUnderPointer = (clientX: number, clientY: number) => {
    const el = document.elementFromPoint(clientX, clientY) as HTMLElement | null
    if (!el) return null

    const portEl = el.closest?.('[data-port="1"]') as HTMLElement | null
    if (!portEl) return null

    const nodeId = portEl.dataset.nodeid
    const side = portEl.dataset.side as 'left' | 'right' | undefined
    if (!nodeId || (side !== 'left' && side !== 'right')) return null

    return { nodeId, side }
  }

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return

    const t = e.target as HTMLElement
    const isBackground = t.dataset?.bg === '1'
    const isSvg = e.target === e.currentTarget
    if (!isBackground && !isSvg) return

    // IMPORTANT: don't start a pan-drag while connecting
    if (connecting) return

    clearSelection()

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
    if (connecting && updateConnectPreview) {
      updateConnectPreview({
        pointerId: connecting.pointerId,
        world: clientToWorldPx(e)
      })
    }

    if (!drag) return
    if (e.pointerId !== drag.pointerId) return

    const dx = e.clientX - drag.px
    const dy = e.clientY - drag.py

    setViewport((v) => {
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

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    endDrag(e)

    // NEW: if connecting, decide drop target here (not on destination port)
    if (connecting && finishConnect && cancelConnect) {
      const hit = resolvePortUnderPointer(e.clientX, e.clientY)

      if (hit) {
        finishConnect({
          pointerId: connecting.pointerId,
          toNodeId: hit.nodeId,
          toSide: hit.side
        })
      } else {
        cancelConnect(connecting.pointerId)
      }

      return
    }

    // otherwise, normal background release does nothing special
  }

  const onPointerCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    endDrag(e)
    if (connecting && cancelConnect) cancelConnect(connecting.pointerId)
  }

  const onPointerLeave = (e: React.PointerEvent<SVGSVGElement>) => {
    endDrag(e)
    if (connecting && cancelConnect) cancelConnect(connecting.pointerId)
  }

  const onWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault()
    if (!svgRef.current) return
    if (!size.w || !size.h) return

    if (e.metaKey) {
      const rect = svgRef.current.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top

      const intensity = 0.0015
      const factor = Math.exp(-e.deltaY * intensity)

      const nextZoom = clamp(viewport.zoom * factor, ZOOM.min, ZOOM.max)
      if (nextZoom === viewport.zoom) return

      const wx = (mx - viewport.x) / viewport.zoom
      const wy = (my - viewport.y) / viewport.zoom

      const nextX = mx - wx * nextZoom
      const nextY = my - wy * nextZoom

      const next = clampViewport(nextX, nextY, nextZoom)
      setViewport((v) => ({ ...v, ...next }))
      return
    }

    const panX = e.shiftKey ? e.deltaY : e.deltaX
    const panY = e.shiftKey ? 0 : e.deltaY

    const next = clampViewport(viewport.x - panX, viewport.y - panY, viewport.zoom)
    setViewport((v) => ({ ...v, ...next }))
  }

  return (
    <>
      <div className={styles.wrapper}>
        <svg
          ref={svgRef}
          className={styles.svg}
          xmlns='http://www.w3.org/2000/svg'
          aria-hidden='true'
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onPointerLeave={onPointerLeave}
          onWheel={onWheel}
        >
          <defs>
            <pattern id='dots' width={RULE} height={RULE} patternUnits='userSpaceOnUse'>
              <circle cx={RULE / 2} cy={RULE / 2} r={1.25} />
            </pattern>
          </defs>

          <g transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}>
            <rect
              data-bg='1'
              x={WORLD.minX * RULE}
              y={WORLD.minY * RULE}
              width={WORLD.width * RULE}
              height={WORLD.height * RULE}
              fill='url(#dots)'
            />

            {/* make sure edges never eat pointer events */}
            <g pointerEvents='none'>
              <TaskEdges />
            </g>

            {nodes.map((node) => (
              <TaskNode key={node.id} node={node} />
            ))}
          </g>
        </svg>
      </div>

      <PropertiesPanel />
    </>
  )
}

export default TaskInterface
