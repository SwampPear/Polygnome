import { create } from 'zustand'
import { RunEvent, RoutineRunStatus } from '@/lib/routine/runTypes'

export type RoutineRunMeta = {
  runId: string
  runNumber: number
  routineId?: string
  status?: RoutineRunStatus
  nodeCount?: number
  startedAt?: string
  finishedAt?: string
  resultPreview?: string
  failedNodeId?: string
  failedNodeIndex?: number
  sourceEventId?: string
}

type ThreadScopedMap<T> = Record<string, T>

type RoutineCardState = {
  routineCardRunsByMessageId: ThreadScopedMap<Record<string, RoutineRunMeta[]>>
  runEventsByRunId: Record<string, RunEvent[]>
  expandedRunIdByMessageId: ThreadScopedMap<Record<string, string | null>>
  setRunsForMessage: (threadId: string, messageId: string, runs: RoutineRunMeta[]) => void
  addRunToMessage: (threadId: string, messageId: string, run: RoutineRunMeta) => void
  updateRunMeta: (threadId: string, messageId: string, runId: string, data: Partial<RoutineRunMeta>) => void
  setExpandedRunId: (threadId: string, messageId: string, runId: string | null) => void
  appendRunEvents: (runId: string, events: RunEvent[]) => void
}

export const useRoutineCardStore = create<RoutineCardState>((set, _get) => ({
  routineCardRunsByMessageId: {},
  runEventsByRunId: {},
  expandedRunIdByMessageId: {},

  setRunsForMessage: (threadId, messageId, runs) => {
    if (!threadId || !messageId) return
    set(state => {
      const threadRuns = state.routineCardRunsByMessageId[threadId] ?? {}
      return {
        routineCardRunsByMessageId: {
          ...state.routineCardRunsByMessageId,
          [threadId]: { ...threadRuns, [messageId]: runs }
        }
      }
    })
  },

  addRunToMessage: (threadId, messageId, run) => {
    if (!threadId || !messageId || !run?.runId) return
    set(state => {
      const threadRuns = state.routineCardRunsByMessageId[threadId] ?? {}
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
        routineCardRunsByMessageId: {
          ...state.routineCardRunsByMessageId,
          [threadId]: { ...threadRuns, [messageId]: nextRuns }
        }
      }
    })
  },

  updateRunMeta: (threadId, messageId, runId, data) => {
    if (!threadId || !messageId || !runId) return
    set(state => {
      const threadRuns = state.routineCardRunsByMessageId[threadId] ?? {}
      const existing = threadRuns[messageId] ?? []
      let updated = false
      const next = existing.map(r => {
        if (r.runId !== runId) return r
        updated = true
        return { ...r, ...data }
      })
      if (!updated) return state
      return {
        routineCardRunsByMessageId: {
          ...state.routineCardRunsByMessageId,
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
