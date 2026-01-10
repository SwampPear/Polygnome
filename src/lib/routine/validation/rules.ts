import { buildAdjacency, buildReverseAdjacency, detectCycles, hasPath, reachableFromSources } from './graph'
import type {
  RoutineEdgeLike,
  RoutineNodeLike,
  RoutineValidationError,
  RoutineValidationResult
} from './types'

type RuleResult = Pick<RoutineValidationResult, 'errors' | 'warnings'>

type RuleContext = {
  adjacency: ReturnType<typeof buildAdjacency>
  reverseAdjacency: ReturnType<typeof buildReverseAdjacency>
  inputs: RoutineNodeLike[]
  outputs: RoutineNodeLike[]
}

type RuleFn = (nodes: RoutineNodeLike[], edges: RoutineEdgeLike[], ctx: RuleContext) => RuleResult

const isDisabled = (node: RoutineNodeLike) => {
  const disabledFlag = (node as any)?.disabled
  return disabledFlag === true
}

const getTitle = (node: RoutineNodeLike) => {
  const t = (node as any)?.title
  return typeof t === 'string' && t.trim() ? t.trim() : 'Node'
}

export const ruleHasInputOutput: RuleFn = (nodes) => {
  const hasInput = nodes.some((n) => n?.type === 'input')
  const hasOutput = nodes.some((n) => n?.type === 'output')

  const errors: RoutineValidationError[] = []
  if (!hasInput) errors.push({ id: 'missing_input', message: 'Add at least one input node' })
  if (!hasOutput) errors.push({ id: 'missing_output', message: 'Add at least one output node' })

  return { errors, warnings: [] }
}

export const ruleHasPathInputToOutput: RuleFn = (_nodes, _edges, ctx) => {
  const errors: RoutineValidationError[] = []
  if (!ctx.inputs.length || !ctx.outputs.length) return { errors, warnings: [] }

  const inputIds = ctx.inputs.map((n) => n.id)
  const outputIds = ctx.outputs.map((n) => n.id)
  const has = hasPath(inputIds, outputIds, ctx.adjacency)

  if (!has) {
    errors.push({
      id: 'no_input_to_output_path',
      message: 'Connect the graph from an input to an output'
    })
  }

  return { errors, warnings: [] }
}

export const ruleNoOrphans: RuleFn = (nodes, _edges, ctx) => {
  const errors: RoutineValidationError[] = []
  if (!ctx.inputs.length || !ctx.outputs.length) return { errors, warnings: [] }

  const activeNodes = nodes.filter((n) => !isDisabled(n))

  const reachableFromInput = reachableFromSources(
    ctx.inputs.map((n) => n.id),
    ctx.adjacency
  )

  const canReachOutput = reachableFromSources(
    ctx.outputs.map((n) => n.id),
    ctx.reverseAdjacency
  )

  activeNodes.forEach((node) => {
    if (node.type !== 'input' && !reachableFromInput.has(node.id)) {
      errors.push({
        id: 'orphan_unreachable_from_input',
        nodeId: node.id,
        message: `${getTitle(node)} cannot be reached from any input`
      })
    }
    if (node.type !== 'output' && !canReachOutput.has(node.id)) {
      errors.push({
        id: 'orphan_cannot_reach_output',
        nodeId: node.id,
        message: `${getTitle(node)} cannot reach any output`
      })
    }
  })

  return { errors, warnings: [] }
}

export const ruleRequiredFields: RuleFn = (nodes) => {
  const errors: RoutineValidationError[] = []
  nodes.forEach((node) => {
    if (isDisabled(node)) return
    if (node.type === 'prompt') {
      const prompt = (node as any)?.data?.prompt
      if (typeof prompt !== 'string' || !prompt.trim()) {
        errors.push({
          id: 'missing_required_field',
          nodeId: node.id,
          message: `${getTitle(node)}: prompt is required`
        })
      }
    }
  })
  return { errors, warnings: [] }
}

export const ruleNoCycles: RuleFn = (nodes, _edges, ctx) => {
  const errors: RoutineValidationError[] = []
  const nodeIds = nodes.map((n) => n.id)
  const res = detectCycles(nodeIds, ctx.adjacency)
  if (res.hasCycle) {
    const firstCycle = res.cycles[0] ?? []
    errors.push({
      id: 'cycle_detected',
      nodeId: firstCycle[0],
      message: 'Cycles are not allowed in this routine',
      meta: { cycles: res.cycles }
    })
  }
  return { errors, warnings: [] }
}

export const ruleTypeCompatibility: RuleFn = () => {
  // No type metadata in current schema; keep placeholder for future rules.
  return { errors: [], warnings: [] }
}

export const ROUTINE_VALIDATION_RULES: RuleFn[] = [
  ruleHasInputOutput,
  ruleHasPathInputToOutput,
  ruleNoOrphans,
  ruleRequiredFields,
  ruleNoCycles,
  ruleTypeCompatibility
]
