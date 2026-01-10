import type { RoutineEdgeLike, RoutineNodeLike, RoutineValidationResult } from './types'
import { buildAdjacency, buildReverseAdjacency } from './graph'
import { ROUTINE_VALIDATION_RULES } from './rules'

const ensureArray = <T>(val: T[] | unknown): T[] => (Array.isArray(val) ? (val as T[]) : [])

export const validateRoutine = (
  nodesInput: RoutineNodeLike[] = [],
  edgesInput: RoutineEdgeLike[] = []
): RoutineValidationResult => {
  const nodes = ensureArray<RoutineNodeLike>(nodesInput).filter(
    (n) => n && typeof (n as any).id === 'string'
  )
  const edges = ensureArray<RoutineEdgeLike>(edgesInput)

  const inputs = nodes.filter((n) => n.type === 'input')
  const outputs = nodes.filter((n) => n.type === 'output')
  const adjacency = buildAdjacency(edges)
  const reverseAdjacency = buildReverseAdjacency(edges)

  const errors: RoutineValidationResult['errors'] = []
  const warnings: RoutineValidationResult['warnings'] = []

  const ctx = { inputs, outputs, adjacency, reverseAdjacency }

  ROUTINE_VALIDATION_RULES.forEach((rule) => {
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
