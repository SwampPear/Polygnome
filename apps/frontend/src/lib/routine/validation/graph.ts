import type { Edge } from '../types'

type AdjacencyMap = Map<string, Set<string>>

const normalizeEdge = (edge: Edge) => {
  const from = (edge as any)?.from?.nodeId
  const to = (edge as any)?.to?.nodeId
  if (typeof from !== 'string' || typeof to !== 'string') return null
  return { from, to }
}

const ensureSet = (map: AdjacencyMap, key: string) => {
  if (!map.has(key)) map.set(key, new Set())
  return map.get(key)!
}

export const buildAdjacency = (edges: Edge[]): AdjacencyMap => {
  const map: AdjacencyMap = new Map()
  edges.forEach((edge) => {
    const normalized = normalizeEdge(edge)
    if (!normalized) return
    ensureSet(map, normalized.from).add(normalized.to)
  })
  return map
}

export const buildReverseAdjacency = (edges: Edge[]): AdjacencyMap => {
  const map: AdjacencyMap = new Map()
  edges.forEach((edge) => {
    const normalized = normalizeEdge(edge)
    if (!normalized) return
    ensureSet(map, normalized.to).add(normalized.from)
  })
  return map
}

export const reachableFromSources = (sources: string[], adjacency: AdjacencyMap) => {
  const visited = new Set<string>()
  const queue = [...sources]
  while (queue.length > 0) {
    const current = queue.shift()
    if (!current || visited.has(current)) continue
    visited.add(current)
    const next = adjacency.get(current)
    if (!next) continue
    next.forEach((neighbor) => {
      if (!visited.has(neighbor)) queue.push(neighbor)
    })
  }
  return visited
}

export const hasPath = (sources: string[], targets: string[], adjacency: AdjacencyMap) => {
  if (!sources.length || !targets.length) return false
  const reachable = reachableFromSources(sources, adjacency)
  return targets.some((t) => reachable.has(t))
}

export const detectCycles = (nodeIds: string[], adjacency: AdjacencyMap) => {
  const color = new Map<string, number>() // 0=unvisited,1=visiting,2=done
  const stack: string[] = []
  const cycles: string[][] = []

  const dfs = (nodeId: string) => {
    color.set(nodeId, 1)
    stack.push(nodeId)

    const neighbors = adjacency.get(nodeId)
    neighbors?.forEach((next) => {
      const state = color.get(next) ?? 0
      if (state === 0) {
        dfs(next)
      } else if (state === 1) {
        cycles.push([...stack, next])
      }
    })

    stack.pop()
    color.set(nodeId, 2)
  }

  nodeIds.forEach((id) => {
    if ((color.get(id) ?? 0) === 0) dfs(id)
  })

  return { hasCycle: cycles.length > 0, cycles }
}
