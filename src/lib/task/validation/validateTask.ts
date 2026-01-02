import type { TaskEdgeLike, TaskNodeLike, TaskValidationResult } from './types'
import { buildAdjacency, buildReverseAdjacency } from './graph'
import { TASK_VALIDATION_RULES } from './rules'

const ensureArray = <T>(val: T[] | unknown): T[] => (Array.isArray(val) ? (val as T[]) : [])

export const validateTask = (
  nodesInput: TaskNodeLike[] = [],
  edgesInput: TaskEdgeLike[] = []
): TaskValidationResult => {
  const nodes = ensureArray<TaskNodeLike>(nodesInput).filter(
    (n) => n && typeof (n as any).id === 'string'
  )
  const edges = ensureArray<TaskEdgeLike>(edgesInput)

  const inputs = nodes.filter((n) => n.type === 'input')
  const outputs = nodes.filter((n) => n.type === 'output')
  const adjacency = buildAdjacency(edges)
  const reverseAdjacency = buildReverseAdjacency(edges)

  const errors: TaskValidationResult['errors'] = []
  const warnings: TaskValidationResult['warnings'] = []

  const ctx = { inputs, outputs, adjacency, reverseAdjacency }

  TASK_VALIDATION_RULES.forEach((rule) => {
    const res = rule(nodes, edges, ctx)
    if (res.errors?.length) errors.push(...res.errors)
    if (res.warnings?.length) warnings.push(...res.warnings)
  })

  return {
    isValid: errors.length === 0,
    errors,
    warnings
  }
}
