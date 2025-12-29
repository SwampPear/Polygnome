// Role corresponding to an event.
export type ThreadEventRole = 'user' | 'assistant' | 'system'

export type TaskPayloadKind = 'task-search' | 'task-selection'

export type TaskEventPayload = {
  kind: TaskPayloadKind
  taskId?: string
  taskTitle?: string
  query?: string
}

// Thread event model.
export type ThreadEvent = {
  id: string
  threadId: string
  seq: number
  type: 'message' | 'task' | string
  role?: ThreadEventRole
  content?: string
  payload?: TaskEventPayload | null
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
