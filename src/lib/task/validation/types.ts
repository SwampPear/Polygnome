import type { Edge, Node } from '../types'

export type TaskValidationErrorId =
  | 'missing_input'
  | 'missing_output'
  | 'no_input_to_output_path'
  | 'orphan_unreachable_from_input'
  | 'orphan_cannot_reach_output'
  | 'missing_required_field'
  | 'cycle_detected'
  | 'type_mismatch'

export type TaskValidationError = {
  id: TaskValidationErrorId
  message: string
  nodeId?: string
  edgeId?: string
  severity?: 'error' | 'warning'
  meta?: Record<string, any>
}

export type TaskValidationResult = {
  isValid: boolean
  errors: TaskValidationError[]
  warnings: TaskValidationError[]
}

export type TaskNodeLike = (Pick<Node, 'id' | 'type'> & Partial<Node> & Record<string, any>)
export type TaskEdgeLike = Edge & Record<string, any>
