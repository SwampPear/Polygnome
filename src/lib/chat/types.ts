import { RoutineRunStatus } from '@/lib/routine/runTypes'

// Role corresponding to an event.
export type ThreadEventRole = 'user' | 'assistant' | 'system'

export type RoutinePayloadKind = 'routine-search' | 'routine-selection' | 'task-search' | 'task-selection'

export type CodeOutputStream = "stdout" | "stderr"

export type CodeOutputChunk = {
  id: string
  text: string
  stream?: CodeOutputStream
  lang?: string
  createdAt?: string
}

export type RoutineEventPayload = {
  kind: RoutinePayloadKind
  routineId?: string
  taskId?: string
  routineTitle?: string
  taskTitle?: string
  query?: string
}

export type RoutineRunEventPayload = {
  runId?: string
  routineId?: string
  taskId?: string
  routineTitle?: string
  taskTitle?: string
  nodeCount?: number
  status?: RoutineRunStatus
  runStatus?: RoutineRunStatus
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
  type: 'message' | 'routine' | 'routine_run' | 'task' | 'task_run' | string
  role?: ThreadEventRole
  content?: string
  codeOutput?: string
  codeOutputs?: CodeOutputChunk[]
  meta?: Record<string, any> | null
  payload?: RoutineEventPayload | RoutineRunEventPayload | null
  createdAt: string
}

// Assistant pending signifier.
export type PendingAssistant = {
  tempId: string
  role: 'assistant'
  content: string
  status: 'streaming' | 'error'
  codeOutputs?: CodeOutputChunk[]
}

// For streaming.
export type NDJSONChunk =
  | { type: 'delta'; delta: string; modelId?: string }
  | { type: "code_output" | "tool_output"; text?: string; stream?: CodeOutputStream; lang?: string; modelId?: string }
  | { type: 'done'; modelId?: string }
  | { type: 'error'; error?: string; modelId?: string }
