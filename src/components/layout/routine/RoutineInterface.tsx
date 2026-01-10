'use client'

import { apiFetch } from '@/lib/api/api'
import { validateRoutine } from '@/lib/routine/validate'
import { useRoutineEditorStore } from '@/store/routineEditor.store'
import { useParams, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import PropertiesPanel from './PropertiesPanel'
import RoutineEdges from './RoutineEdges'
import styles from './RoutineInterface.module.css'
import RoutineNode from './node/RoutineNode'
import ValidationPanel from './ValidationPanel'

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

// very loose typing for debug load
type AnyRoutineResponse =
  | { nodes?: any[]; edges?: any[] }
  | { routine?: { nodes?: any[]; edges?: any[] } }

const RoutineInterface = () => {
  const params = useParams<{ slug: string }>()
  const searchParams = useSearchParams()
  const routineId = useMemo(() => params?.slug ?? '', [params])

  const nodes = useRoutineEditorStore((s) => s.nodes)
  const edges = useRoutineEditorStore((s) => s.edges)

  const viewport = useRoutineEditorStore((s) => s.viewport)
  const setViewport = useRoutineEditorStore((s) => s.setViewport)
  const clearSelection = useRoutineEditorStore((s) => s.clearSelection)
  const selectNode = useRoutineEditorStore((s) => s.selectNode)

  // --- autosave helpers (from your store changes) ---
  const bindRoutine = useRoutineEditorStore(
    (s) => (s as any).bindRoutine as ((id: string) => void) | undefined
  )
  const unbindRoutine = useRoutineEditorStore((s) => (s as any).unbindRoutine as (() => void) | undefined)
  const saveNow = useRoutineEditorStore((s) => (s as any).saveNow as (() => Promise<void>) | undefined)

  const saveTickRef = useRef(0)
  const loadedOnceRef = useRef(false)
  const focusedNodeRef = useRef<string | null>(null)

  // ✅ NEW: load routine graph into Zustand on mount
  useEffect(() => {
    if (!routineId) return

    bindRoutine?.(routineId)

    void (async () => {
      try {
        // alert(`[routine load] GET /routine/${routineId}`)
        const res = await apiFetch<AnyRoutineResponse>(`/routine/${routineId}`, { method: 'GET' })

        const loadedNodes = (res as any)?.routine?.nodes ?? (res as any)?.nodes ?? []
        const loadedEdges = (res as any)?.routine?.edges ?? (res as any)?.edges ?? []

        // hydrate store directly (no store API needed)
        const nodes = Array.isArray(loadedNodes) ? loadedNodes : []
        const edges = Array.isArray(loadedEdges) ? loadedEdges : []
        useRoutineEditorStore.setState({
          nodes,
          edges,
          validation: validateRoutine(nodes, edges)
        })

        loadedOnceRef.current = true
        // alert(`[routine load] ✅ loaded nodes=${loadedNodes?.length ?? 0} edges=${loadedEdges?.length ?? 0}`)
      } catch (err: any) {
        // alert(`[routine load] ❌ failed: ${err?.message ?? String(err)}`)
      }
    })()

    return () => {
      unbindRoutine?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routineId])

  // ✅ autosave every 5s + debug
  useEffect(() => {
    if (!routineId) return

    const id = window.setInterval(() => {
      saveTickRef.current += 1
      const tick = saveTickRef.current

      if (!saveNow) {
        // alert(`[autosave] tick #${tick} saveNow is undefined`)
        return
      }

      // if you want to avoid saving before we’ve ever loaded once:
      if (!loadedOnceRef.current) {
        // alert(`[autosave] tick #${tick} skipping (not loaded yet)`)
        return
      }

      // alert(`[autosave] tick #${tick} saving nodes=${nodes.length} edges=${edges.length}`)

      void (async () => {
        try {
          await saveNow()
          // alert(`[autosave] ✅ saved (tick #${tick})`)
        } catch (err: any) {
          // alert(`[autosave] ❌ save failed: ${err?.message ?? String(err)}`)
        }
      })()
    }, 5000)

    const onVisibility = () => {
      if (document.visibilityState !== 'visible') {
        // alert('[autosave] visibility flush')
        void saveNow?.()
      }
    }

    const onBeforeUnload = () => {
      // alert('[autosave] beforeunload flush')
      void saveNow?.()
    }

    window.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('beforeunload', onBeforeUnload)

    return () => {
      window.clearInterval(id)
      void saveNow?.()
      window.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
    // IMPORTANT: do not depend on nodes/edges or the interval will restart constantly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routineId])

  // Focus a node from query params once nodes are loaded.
  useEffect(() => {
    const focusNode = searchParams.get('focusNode')
    if (!focusNode) return
    if (!nodes || nodes.length === 0) return
    if (focusedNodeRef.current === focusNode) return
    const exists = nodes.some((n) => n.id === focusNode)
    if (!exists) return
    focusedNodeRef.current = focusNode
    selectNode?.(focusNode)
  }, [searchParams, nodes, selectNode])

  // --- connecting support ---
  const connecting = useRoutineEditorStore((s) => s.connecting)
  const updateConnectPreview = useRoutineEditorStore(
    (s) =>
      (s as any).updateConnectPreview as
        | ((opts: { pointerId: number; world: { x: number; y: number } }) => void)
        | undefined
  )
  const cancelConnect = useRoutineEditorStore(
    (s) => (s as any).cancelConnect as ((pointerId: number) => void) | undefined
  )
  const finishConnect = useRoutineEditorStore(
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
    }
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
    //e.preventDefault()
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
            <RoutineEdges />
            {nodes.map((node) => (
              <RoutineNode key={node.id} node={node} />
            ))}
          </g>
        </svg>
      </div>
      <ValidationPanel />
      <PropertiesPanel />
    </>
  )
}

export default RoutineInterface
