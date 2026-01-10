import { create } from 'zustand'
import { NodeRun, RunEvent, RoutineRun } from '@/lib/routine/runTypes'

type RunRecord = {
  run: RoutineRun
  nodeRuns: Record<string, NodeRun>
}

type RunStore = {
  runs: Record<string, RunRecord>
  latestByRoutine: Record<string, string>
  setLatestForRoutine: (threadId: string, routineId: string, runId: string) => void
  latestBySelection: Record<string, string>
  setLatestForSelection: (selectionKey: string, runId: string) => void
  upsertRun: (run: RoutineRun, nodeRuns?: NodeRun[]) => void
  applyEvent: (evt: RunEvent) => void
}

const statusByEvent: Record<string, RoutineRun['status']> = {
  'run.created': 'queued',
  'run.started': 'running',
  'run.resumed': 'running',
  'run.paused': 'paused',
  'run.running': 'running',
  'run.queued': 'queued',
  'run.failed': 'failed',
  'run.succeeded': 'succeeded',
  'run.canceled': 'canceled'
}

const isFinal = (status: RoutineRun['status']) => ['failed', 'succeeded', 'canceled'].includes(status)

export const useRunStore = create<RunStore>((set, get) => ({
  runs: {},
  latestByRoutine: {},
  latestBySelection: {},

  setLatestForRoutine: (threadId, routineId, runId) => {
    const key = `${threadId}:${routineId}`
    set(state => ({
      latestByRoutine: { ...state.latestByRoutine, [key]: runId }
    }))
  },

  setLatestForSelection: (selectionKey, runId) => {
    if (!selectionKey) return
    set(state => ({
      latestBySelection: { ...state.latestBySelection, [selectionKey]: runId }
    }))
  },

  upsertRun: (run, nodeRuns = []) =>
    set(state => {
      const prev = state.runs[run.id]
      const prevRun = prev?.run ?? ({} as RoutineRun)
      const nodes = { ...(prev?.nodeRuns ?? {}) }
      nodeRuns.forEach(n => {
        nodes[n.nodeId] = { ...nodes[n.nodeId], ...n }
      })

      return {
        runs: {
          ...state.runs,
          [run.id]: {
            run: { ...prevRun, ...run },
            nodeRuns: nodes
          }
        }
      }
    }),

  applyEvent: evt =>
    set(state => {
      if (!evt.runId) return state

      const record = state.runs[evt.runId] ?? {
        run: {
          id: evt.runId,
          routineId: '',
          threadId: '',
          status: 'queued',
          createdAt: evt.timestamp
        },
        nodeRuns: {}
      }

      const nextRun: RoutineRun = { ...record.run }
      const nextNodes: Record<string, NodeRun> = { ...record.nodeRuns }

      const mappedStatus = statusByEvent[evt.event]
      if (mappedStatus) {
        nextRun.status = mappedStatus
        if (isFinal(mappedStatus)) {
          nextRun.finishedAt = evt.timestamp
        }
        if (evt.event === 'run.started' && !nextRun.startedAt) {
          nextRun.startedAt = evt.timestamp
        }
      }

      if (evt.event.startsWith('node.') && evt.nodeId) {
        const existing = nextNodes[evt.nodeId] ?? {
          id: evt.nodeId,
          runId: evt.runId,
          nodeId: evt.nodeId,
          status: 'queued'
        }

        const updated: NodeRun = { ...existing }
        if (evt.event === 'node.started') {
          updated.status = 'running'
          updated.startedAt = evt.timestamp
        } else if (evt.event === 'node.completed') {
          updated.status = 'succeeded'
          updated.finishedAt = evt.timestamp
          if (evt.payload !== undefined) updated.outputJson = evt.payload
        } else if (evt.event === 'node.failed') {
          updated.status = 'failed'
          updated.finishedAt = evt.timestamp
          updated.errorText = (evt.payload as any)?.error ?? 'Node failed'
        } else if (evt.event === 'node.log') {
          const logs = Array.isArray(updated.logsJson) ? updated.logsJson : []
          const incoming = Array.isArray(evt.payload?.logs) ? evt.payload.logs : []
          updated.logsJson = [...logs, ...incoming]
        }

        nextNodes[evt.nodeId] = updated
      }

      return {
        runs: {
          ...state.runs,
          [evt.runId]: {
            run: nextRun,
            nodeRuns: nextNodes
          }
        }
      }
    })
}))
