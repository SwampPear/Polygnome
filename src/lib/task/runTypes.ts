export type TaskRunStatus = 'queued' | 'running' | 'paused' | 'failed' | 'succeeded' | 'canceled'
export type NodeRunStatus = 'queued' | 'running' | 'paused' | 'failed' | 'succeeded' | 'canceled'

export type TaskRun = {
  id: string
  taskId: string
  threadId: string
  status: TaskRunStatus
  createdAt: string
  startedAt?: string
  finishedAt?: string
  updatedAt?: string
}

export type NodeRun = {
  id: string
  runId: string
  nodeId: string
  status: NodeRunStatus
  startedAt?: string
  finishedAt?: string
  inputJson?: any
  outputJson?: any
  errorText?: string
  logsJson?: any
}

export type RunEvent = {
  event: string
  runId: string
  nodeId?: string
  timestamp: string
  payload?: any
}

export type RunStateResponse = {
  run: TaskRun
  nodeRuns: NodeRun[]
}
