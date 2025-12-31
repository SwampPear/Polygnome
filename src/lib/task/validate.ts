import type { Edge, Node, NodeType } from './types'

export type TaskValidationErrorId = 'missing_input' | 'missing_output'

export type TaskValidationError = { id: TaskValidationErrorId; message: string }

export type TaskValidationResult = {
  isValid: boolean
  errors: TaskValidationError[]
}

type TaskNodeLike = Pick<Node, 'type'> | { type?: NodeType | string | null }
type TaskEdgeLike = Edge | Record<string, any>

export const validateTask = (
  nodes: TaskNodeLike[],
  edges: TaskEdgeLike[] = []
): TaskValidationResult => {
  const hasInput = nodes.some((n) => n?.type === 'input')
  const hasOutput = nodes.some((n) => n?.type === 'output')

  const errors: TaskValidationError[] = []

  if (!hasInput) errors.push({ id: 'missing_input', message: 'Add at least one input node' })
  if (!hasOutput) errors.push({ id: 'missing_output', message: 'Add at least one output node' })

  return {
    isValid: errors.length === 0,
    errors
  }
}
