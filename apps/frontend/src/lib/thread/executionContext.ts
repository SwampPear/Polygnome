import type { CodeOutputChunk, ThreadEvent } from '../chat/types'
import { extractDisplayText } from '../routine/runOutput'

export type ExecutionContextMessage = {
  id: string
  role: 'user' | 'assistant'
  createdAt: string
  content: string
  kind: 'chat' | 'task_execution'
  meta?: {
    threadId?: string
    executionId?: string
    taskId?: string
    taskTitle?: string
    nodeId?: string
    nodeLabel?: string
  }
}

type RunRecordLike = {
  run?: {
    id?: string
  }
  nodeRuns?: Record<
    string,
    {
      nodeId?: string
      status?: string
      outputJson?: unknown
      errorText?: string
      startedAt?: string
      finishedAt?: string
    }
  >
}

type ExecutionContextOptions = {
  events: ThreadEvent[]
  runsById: Record<string, RunRecordLike>
  threadId?: string
  charLimit?: number
  keepRecentCount?: number
}

const DEFAULT_CHAR_LIMIT = 250000
const DEFAULT_KEEP_RECENT = 30

const parseRunPayload = (event: ThreadEvent) => {
  if (event.type !== 'routine_run' && event.type !== 'task_run') return null
  let payload: any = null
  if (typeof event.payload === 'string') {
    try {
      payload = JSON.parse(event.payload)
    } catch {
      payload = null
    }
  } else {
    payload = event.payload ?? null
  }
  if (!payload) return null
  const runId = payload.runId ? String(payload.runId) : undefined
  if (!runId) return null
  return {
    runId,
    routineId: payload.routineId ? String(payload.routineId) : payload.taskId ? String(payload.taskId) : undefined,
    routineTitle: payload.routineTitle ?? payload.taskTitle,
    resultPreview: payload.resultPreview
  }
}

const orderNodes = (nodes: RunRecordLike['nodeRuns']) => {
  const list = Object.values(nodes ?? {})
  const toTime = (value?: string) => {
    if (!value) return 0
    const time = new Date(value).getTime()
    return Number.isNaN(time) ? 0 : time
  }
  return list.sort((a, b) => {
    const aTime = toTime(a.finishedAt || a.startedAt)
    const bTime = toTime(b.finishedAt || b.startedAt)
    if (aTime !== bTime) return aTime - bTime
    const aId = a.nodeId ?? ''
    const bId = b.nodeId ?? ''
    return aId.localeCompare(bId)
  })
}

const joinOutputs = (parts: string[]) => {
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0]
  return parts.join('\n\n---\n\n')
}

const prefixStderrLines = (text: string) => {
  if (!text) return ''
  return text
    .split('\n')
    .map(line => `stderr | ${line}`)
    .join('\n')
}

const buildCodeOutputText = (chunks: CodeOutputChunk[] | undefined) => {
  if (!chunks || chunks.length === 0) return ''
  const parts = chunks
    .map(chunk => {
      const text = typeof chunk.text === 'string' ? chunk.text : ''
      if (!text) return ''
      if (chunk.stream === 'stderr') return prefixStderrLines(text)
      return text
    })
    .filter(Boolean)
  return joinOutputs(parts)
}

const buildRunOutputText = (run: RunRecordLike | undefined, fallback?: string) => {
  if (!run) return fallback ?? ''
  const nodes = orderNodes(run.nodeRuns)
  const texts = nodes
    .map(node => {
      if (node.errorText) return String(node.errorText)
      if (node.outputJson === undefined) return ''
      return extractDisplayText(node.outputJson)
    })
    .filter(Boolean)
  if (texts.length > 0) return joinOutputs(texts)
  return fallback ?? ''
}

const buildContextMessages = (opts: ExecutionContextOptions): ExecutionContextMessage[] => {
  const ordered = opts.events.slice().sort((a, b) => a.seq - b.seq)

  return ordered.flatMap<ExecutionContextMessage>(event => {
    if (event.type === 'message') {
      const role: ExecutionContextMessage['role'] | null =
        event.role === 'assistant' ? 'assistant' : event.role === 'user' ? 'user' : null
      if (!role) return []
      const codeOutputText = buildCodeOutputText(event.codeOutputs)
      const legacyOutput = typeof event.codeOutput === 'string' ? event.codeOutput : ''
      const metaOutput =
        event.meta && typeof event.meta === 'object' && 'codeOutput' in event.meta
          ? String((event.meta as Record<string, any>).codeOutput ?? '')
          : ''
      const fallbackOutput = legacyOutput || metaOutput
      const contentParts = [event.content ?? '', codeOutputText || fallbackOutput].filter(Boolean)
      const content = contentParts.length > 0 ? joinOutputs(contentParts) : ''
      const message: ExecutionContextMessage = {
        id: event.id,
        role,
        createdAt: event.createdAt,
        content,
        kind: 'chat',
        meta: { threadId: event.threadId || opts.threadId }
      }
      return [message]
    }

    if (event.type === 'routine_run' || event.type === 'task_run') {
      const payload = parseRunPayload(event)
      if (!payload?.runId) return []
      const runRecord = opts.runsById[payload.runId]
      const content = buildRunOutputText(runRecord, payload.resultPreview)
      if (!content) return []
      const message: ExecutionContextMessage = {
        id: payload.runId,
        role: 'assistant',
        createdAt: event.createdAt,
        content,
        kind: 'task_execution',
        meta: {
          threadId: event.threadId || opts.threadId,
          executionId: payload.runId,
          taskId: payload.routineId,
          taskTitle: payload.routineTitle
        }
      }
      return [message]
    }

    return []
  })
}

const enforceCharLimit = (messages: ExecutionContextMessage[], limit: number, keepRecentCount: number) => {
  const totalChars = messages.reduce((sum, msg) => sum + msg.content.length, 0)
  if (totalChars <= limit) return messages

  const keepRecent = new Set(
    messages.slice(-keepRecentCount).map(msg => msg.id)
  )
  const keepUsers = new Set(messages.filter(msg => msg.role === 'user').map(msg => msg.id))
  const keepIds = new Set<string>([...keepRecent, ...keepUsers])

  let running = 0
  const newestFirst = messages.slice().reverse()
  newestFirst.forEach(msg => {
    if (keepIds.has(msg.id)) {
      running += msg.content.length
      return
    }
  })

  for (const msg of newestFirst) {
    if (keepIds.has(msg.id)) continue
    if (running + msg.content.length > limit) continue
    keepIds.add(msg.id)
    running += msg.content.length
  }

  return messages.filter(msg => keepIds.has(msg.id))
}

export const buildExecutionContext = (opts: ExecutionContextOptions) => {
  const limit = opts.charLimit ?? DEFAULT_CHAR_LIMIT
  const keepRecentCount = opts.keepRecentCount ?? DEFAULT_KEEP_RECENT
  const base = buildContextMessages(opts)
  return enforceCharLimit(base, limit, keepRecentCount)
}
