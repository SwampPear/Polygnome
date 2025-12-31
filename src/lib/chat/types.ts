import { TaskRunStatus } from '@/lib/task/runTypes'

// Role corresponding to an event.
export type ThreadEventRole = 'user' | 'assistant' | 'system'

export type TaskPayloadKind = 'task-search' | 'task-selection'

export type TaskEventPayload = {
  kind: TaskPayloadKind
  taskId?: string
  taskTitle?: string
  query?: string
}

export type TaskRunEventPayload = {
  runId?: string
  taskId?: string
  taskTitle?: string
  nodeCount?: number
  status?: TaskRunStatus
  runStatus?: TaskRunStatus
  startedAt?: string
  runStartedAt?: string
  finishedAt?: string
  runFinishedAt?: string
  resultPreview?: string
  failedNodeId?: string
  failedNodeIndex?: number
  sourceEventId?: string
}

// Thread event model.
export type ThreadEvent = {
  id: string
  threadId: string
  seq: number
  type: 'message' | 'task' | 'task_run' | string
  role?: ThreadEventRole
  content?: string
  payload?: TaskEventPayload | TaskRunEventPayload | null
  createdAt: string
}

// Assistant pending signifier.
export type PendingAssistant = {
  tempId: string
  role: 'assistant'
  content: string
  status: 'streaming' | 'error'
}

// For streaming.
export type NDJSONChunk =
  | { type: 'delta'; delta: string; modelId?: string }
  | { type: 'done'; modelId?: string }
  | { type: 'error'; error?: string; modelId?: string }
