'use client'

import { Node } from '@/lib/task/types'
import BaseNode, { PAD, RULE, getPrompt } from './BaseNode'

const InputNode = ({ node }: { node: Node }) => {
  return (
    <BaseNode node={node}>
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

const PromptNode = ({ node }: { node: Node }) => {
  const prompt = getPrompt(node)
  const text = prompt ? prompt : 'No prompt'
  return (
    <BaseNode node={node}>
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

const OutputNode = ({ node }: { node: Node }) => {
  return (
    <BaseNode node={node}>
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

const TaskNode = ({ node }: { node: Node }) => {
  switch (node.type) {
    case 'input':
      return <InputNode node={node} />
    case 'prompt':
      return <PromptNode node={node} />
    case 'output':
      return <OutputNode node={node} />
    default:
      return null
  }
}

export default TaskNode
