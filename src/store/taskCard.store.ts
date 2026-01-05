import { create } from 'zustand'
import { RunEvent, TaskRunStatus } from '@/lib/task/runTypes'

export type TaskRunMeta = {
  runId: string
  runNumber: number
  taskId?: string
  status?: TaskRunStatus
  nodeCount?: number
  startedAt?: string
  finishedAt?: string
  resultPreview?: string
  failedNodeId?: string
  failedNodeIndex?: number
  sourceEventId?: string
}

type ThreadScopedMap<T> = Record<string, T>

type TaskCardState = {
  taskCardRunsByMessageId: ThreadScopedMap<Record<string, TaskRunMeta[]>>
  runEventsByRunId: Record<string, RunEvent[]>
  expandedRunIdByMessageId: ThreadScopedMap<Record<string, string | null>>
  setRunsForMessage: (threadId: string, messageId: string, runs: TaskRunMeta[]) => void
  addRunToMessage: (threadId: string, messageId: string, run: TaskRunMeta) => void
  updateRunMeta: (threadId: string, messageId: string, runId: string, data: Partial<TaskRunMeta>) => void
  setExpandedRunId: (threadId: string, messageId: string, runId: string | null) => void
  appendRunEvents: (runId: string, events: RunEvent[]) => void
}

export const useTaskCardStore = create<TaskCardState>((set, _get) => ({
  taskCardRunsByMessageId: {},
  runEventsByRunId: {},
  expandedRunIdByMessageId: {},

  setRunsForMessage: (threadId, messageId, runs) => {
    if (!threadId || !messageId) return
    set(state => {
      const threadRuns = state.taskCardRunsByMessageId[threadId] ?? {}
      return {
        taskCardRunsByMessageId: {
          ...state.taskCardRunsByMessageId,
          [threadId]: { ...threadRuns, [messageId]: runs }
        }
      }
    })
  },

  addRunToMessage: (threadId, messageId, run) => {
    if (!threadId || !messageId || !run?.runId) return
    set(state => {
      const threadRuns = state.taskCardRunsByMessageId[threadId] ?? {}
      const existing = threadRuns[messageId] ?? []
      if (existing.length > 0) {
        // Single-run rule: ignore any attempts to append more runs to the same message.
        return state
      }
      if (existing.some(r => r.runId === run.runId)) {
        return state
      }
      const nextRuns = [run]
      return {
        taskCardRunsByMessageId: {
          ...state.taskCardRunsByMessageId,
          [threadId]: { ...threadRuns, [messageId]: nextRuns }
        }
      }
    })
  },

  updateRunMeta: (threadId, messageId, runId, data) => {
    if (!threadId || !messageId || !runId) return
    set(state => {
      const threadRuns = state.taskCardRunsByMessageId[threadId] ?? {}
      const existing = threadRuns[messageId] ?? []
      let updated = false
      const next = existing.map(r => {
        if (r.runId !== runId) return r
        updated = true
        return { ...r, ...data }
      })
      if (!updated) return state
      return {
        taskCardRunsByMessageId: {
          ...state.taskCardRunsByMessageId,
          [threadId]: { ...threadRuns, [messageId]: next }
        }
      }
    })
  },

  setExpandedRunId: (threadId, messageId, runId) => {
    if (!threadId || !messageId) return
    set(state => {
      const threadExpanded = state.expandedRunIdByMessageId[threadId] ?? {}
      return {
        expandedRunIdByMessageId: {
          ...state.expandedRunIdByMessageId,
          [threadId]: { ...threadExpanded, [messageId]: runId }
        }
      }
    })
  },

  appendRunEvents: (runId, events) => {
    if (!runId || !events?.length) return
    set(state => {
      const existing = state.runEventsByRunId[runId] ?? []
      return {
        runEventsByRunId: {
          ...state.runEventsByRunId,
          [runId]: [...existing, ...events]
        }
      }
    })
  }
}))
