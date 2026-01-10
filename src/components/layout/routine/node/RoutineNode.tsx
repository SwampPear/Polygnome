'use client'

import { useRoutineEditorStore } from '@/store/routineEditor.store'
import { Node } from '@/lib/routine/types'
import BaseNode, { PAD, RULE, getPrompt } from './BaseNode'

const InputNode = ({ node, hasError }: { node: Node; hasError?: boolean }) => {
  return (
    <BaseNode node={node} hasError={hasError}>
      <foreignObject
        x={PAD + 10}
        y={PAD + 10}
        width={Math.max(0, (node.bounds.w * RULE) - 20)}
        height={Math.max(0, (node.bounds.h * RULE) - 20)}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            fontSize: '11px',
            lineHeight: '14px',
            color: 'rgba(255,255,255,.68)',
            userSelect: 'none',
            pointerEvents: 'none',
            overflow: 'hidden',
            wordBreak: 'break-word',
            whiteSpace: 'normal'
          }}
        >
          Input
        </div>
      </foreignObject>
    </BaseNode>
  )
}

const PromptNode = ({ node, hasError }: { node: Node; hasError?: boolean }) => {
  const prompt = getPrompt(node)
  const text = prompt ? prompt : 'No prompt'
  return (
    <BaseNode node={node} showStripe={false} hasError={hasError}>
      <foreignObject
        x={PAD + 10}
        y={PAD + 10}
        width={Math.max(0, (node.bounds.w * RULE) - 20)}
        height={Math.max(0, (node.bounds.h * RULE) - 20)}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            fontSize: '11px',
            lineHeight: '14px',
            color: 'rgba(255,255,255,.68)',
            userSelect: 'none',
            pointerEvents: 'none',
            overflow: 'hidden',
            wordBreak: 'break-word',
            whiteSpace: 'normal'
          }}
        >
          {text}
        </div>
      </foreignObject>
    </BaseNode>
  )
}

const OutputNode = ({ node, hasError }: { node: Node; hasError?: boolean }) => {
  return (
    <BaseNode node={node} hasError={hasError}>
      <foreignObject
        x={PAD + 10}
        y={PAD + 10}
        width={Math.max(0, (node.bounds.w * RULE) - 20)}
        height={Math.max(0, (node.bounds.h * RULE) - 20)}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            fontSize: '11px',
            lineHeight: '14px',
            color: 'rgba(255,255,255,.68)',
            userSelect: 'none',
            pointerEvents: 'none',
            overflow: 'hidden',
            wordBreak: 'break-word',
            whiteSpace: 'normal'
          }}
        >
          Output
        </div>
      </foreignObject>
    </BaseNode>
  )
}

const RoutineNode = ({ node }: { node: Node }) => {
  const hasError = useRoutineEditorStore((s) =>
    s.validation.errors.some((e) => e.nodeId === node.id)
  )

  switch (node.type) {
    case 'input':
      return <InputNode node={node} hasError={hasError} />
    case 'prompt':
      return <PromptNode node={node} hasError={hasError} />
    case 'output':
      return <OutputNode node={node} hasError={hasError} />
    default:
      return null
  }
}

export default RoutineNode
