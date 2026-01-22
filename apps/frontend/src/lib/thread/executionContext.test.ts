import assert from 'node:assert/strict'
import test from 'node:test'
import { buildExecutionContext } from './executionContext'
import type { ThreadEvent } from '../chat/types'

test('buildExecutionContext mixes chat and execution output in order', () => {
  const events: ThreadEvent[] = [
    {
      id: 'm1',
      threadId: 't1',
      seq: 1,
      type: 'message',
      role: 'user',
      content: 'Hello',
      createdAt: '2024-01-01T00:00:00Z'
    },
    {
      id: 'm2',
      threadId: 't1',
      seq: 2,
      type: 'message',
      role: 'assistant',
      content: 'Hi',
      createdAt: '2024-01-01T00:00:01Z'
    },
    {
      id: 'r1',
      threadId: 't1',
      seq: 3,
      type: 'routine_run',
      role: 'system',
      content: '',
      payload: {
        runId: 'run_1',
        routineId: 'routine_1',
        routineTitle: 'My Routine'
      },
      createdAt: '2024-01-01T00:00:02Z'
    }
  ]

  const runsById = {
    run_1: {
      run: { id: 'run_1' },
      nodeRuns: {
        node_a: { nodeId: 'node_a', outputJson: 'First output', finishedAt: '2024-01-01T00:00:03Z' },
        node_b: { nodeId: 'node_b', outputJson: 'Second output', finishedAt: '2024-01-01T00:00:04Z' }
      }
    }
  }

  const context = buildExecutionContext({ events, runsById, threadId: 't1' })

  assert.equal(context.length, 3)
  assert.equal(context[0]?.role, 'user')
  assert.equal(context[1]?.role, 'assistant')
  assert.equal(context[2]?.kind, 'task_execution')
  assert.equal(context[2]?.content, 'First output\n\n---\n\nSecond output')
})

test('buildExecutionContext truncates assistant messages first', () => {
  const events: ThreadEvent[] = [
    {
      id: 'u1',
      threadId: 't1',
      seq: 1,
      type: 'message',
      role: 'user',
      content: 'User',
      createdAt: '2024-01-01T00:00:00Z'
    },
    {
      id: 'a1',
      threadId: 't1',
      seq: 2,
      type: 'message',
      role: 'assistant',
      content: 'A'.repeat(50),
      createdAt: '2024-01-01T00:00:01Z'
    },
    {
      id: 'a2',
      threadId: 't1',
      seq: 3,
      type: 'message',
      role: 'assistant',
      content: 'B'.repeat(50),
      createdAt: '2024-01-01T00:00:02Z'
    }
  ]

  const context = buildExecutionContext({
    events,
    runsById: {},
    threadId: 't1',
    charLimit: 60,
    keepRecentCount: 1
  })

  const ids = context.map(msg => msg.id)
  assert.ok(ids.includes('u1'))
  assert.ok(ids.includes('a2'))
})

test('buildExecutionContext includes assistant code outputs without content', () => {
  const events: ThreadEvent[] = [
    {
      id: 'm1',
      threadId: 't1',
      seq: 1,
      type: 'message',
      role: 'assistant',
      content: '',
      codeOutputs: [
        { id: 'c1', text: 'stdout line', stream: 'stdout' },
        { id: 'c2', text: 'oops', stream: 'stderr' }
      ],
      createdAt: '2024-01-01T00:00:00Z'
    }
  ]

  const context = buildExecutionContext({ events, runsById: {}, threadId: 't1' })

  assert.equal(context.length, 1)
  assert.equal(context[0]?.content, 'stdout line\n\n---\n\nstderr | oops')
})
