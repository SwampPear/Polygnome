import type { Edge, Node } from '../types'

export type RoutineValidationErrorId =
  | 'missing_input'
  | 'missing_output'
  | 'no_input_to_output_path'
  | 'orphan_unreachable_from_input'
  | 'orphan_cannot_reach_output'
  | 'missing_required_field'
  | 'cycle_detected'
  | 'type_mismatch'

export type RoutineValidationError = {
  id: RoutineValidationErrorId
  message: string
  nodeId?: string
  edgeId?: string
  severity?: 'error' | 'warning'
  meta?: Record<string, any>
}

export type RoutineValidationResult = {
  isValid: boolean
  errors: RoutineValidationError[]
  warnings: RoutineValidationError[]
}

export type RoutineNodeLike = (Pick<Node, 'id' | 'type'> & Partial<Node> & Record<string, any>)
export type RoutineEdgeLike = Edge & Record<string, any>
