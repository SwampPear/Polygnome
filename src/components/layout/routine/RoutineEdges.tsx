'use client'

import type { Edge, Node } from '@/lib/routine/types'
import { useRoutineEditorStore } from '@/store/routineEditor.store'

const RULE = 20
const OFFSET = 10
const PAD = 4

const calcNodeRectOrigin = (n: Node) => ({
  ox: (n.bounds.x * RULE) - PAD,
  oy: (n.bounds.y * RULE) - OFFSET - PAD,
  w: (n.bounds.w * RULE) + (PAD * 2),
  h: (n.bounds.h * RULE) + (PAD * 2)
})

const anchorFor = (n: Node, side: 'left' | 'right') => {
  const { ox, oy, w, h } = calcNodeRectOrigin(n)
  const x = side === 'left' ? ox : ox + w
  const y = oy + (h / 2)
  return { x, y }
}

const edgePath = (a: { x: number, y: number }, b: { x: number, y: number }) => {
  const dx = Math.max(60, Math.abs(b.x - a.x) * 0.5)
  const c1 = { x: a.x + dx, y: a.y }
  const c2 = { x: b.x - dx, y: b.y }
  return `M ${a.x} ${a.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${b.x} ${b.y}`
}

const RoutineEdges = () => {
  const nodes = useRoutineEditorStore((s) => s.nodes)
  const edges = useRoutineEditorStore((s) => s.edges)
  const connecting = useRoutineEditorStore((s) => s.connecting)
  const validation = useRoutineEditorStore((s) => s.validation)

  const nodeById = new Map<string, Node>(nodes.map((n) => [n.id, n]))
  const errorEdgeIds = new Set(
    validation.errors.filter((e) => e.edgeId).map((e) => e.edgeId as string)
  )

  const resolved = edges
    .map((e) => {
      const a = nodeById.get(e.from.nodeId)
      const b = nodeById.get(e.to.nodeId)
      if (!a || !b) return null
      return { e, a, b }
    })
    .filter(Boolean) as { e: Edge, a: Node, b: Node }[]

  const previewPath = (() => {
    if (!connecting) return null
    const a = nodeById.get(connecting.from.nodeId)
    if (!a) return null
    const start = anchorFor(a, connecting.from.side)
    const end = connecting.preview
    return edgePath(start, end)
  })()

  return (
    <g pointerEvents='none'>
      {resolved.map(({ e, a, b }) => {
        const start = anchorFor(a, e.from.port)
        const end = anchorFor(b, e.to.port)
        const d = edgePath(start, end)
        const hasError = errorEdgeIds.has(e.id)

        return (
          <path
            key={e.id}
            d={d}
            fill='none'
            stroke={hasError ? 'rgba(255,118,118,.85)' : 'rgba(255,255,255,.20)'}
            strokeWidth={hasError ? 2.5 : 2}
            strokeLinecap='round'
            pointerEvents='none'
          />
        )
      })}

      {previewPath && (
        <path
          d={previewPath}
          fill='none'
          stroke='rgba(255,255,255,.35)'
          strokeWidth={2}
          strokeLinecap='round'
          strokeDasharray='6 6'
          pointerEvents='none'
        />
      )}
    </g>
  )
}

export default RoutineEdges
