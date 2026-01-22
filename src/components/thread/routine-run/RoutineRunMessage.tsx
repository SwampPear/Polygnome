'use client'

import { DownChevronIcon, TaskIcon } from '@/components/icon/Icon'
import Frosted from '@/components/ui/frosted/Frosted'
import type { RoutineRunEventPayload, ThreadEvent } from '@/lib/chat/types'
import { cancelRun, getRun, subscribeRunEvents } from '@/lib/routine/runApi'
import type { RoutineRunStatus } from '@/lib/routine/runTypes'
import { useRunStore } from '@/store/run.store'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import styles from './RoutineRunMessage.module.css'
import RoutineRunTraceList, { TraceNode } from './RoutineRunTraceList'

type RoutineNodeSummary = { id: string; type?: string; title?: string }

type RoutineRunMessageProps = {
  event: ThreadEvent
  nodes?: RoutineNodeSummary[]
  routineStatus?: 'idle' | 'loading' | 'error'
  onEnsureRoutineLoaded?: (routineId: string) => void
  runDisabledReason?: string
}

const FINAL_STATUSES: RoutineRunStatus[] = ['failed', 'succeeded', 'canceled']

const parseRunPayload = (event: ThreadEvent): RoutineRunEventPayload | null => {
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
    nodeCount: payload.nodeCount,
    status: payload.status ?? payload.runStatus,
    startedAt: payload.startedAt ?? payload.runStartedAt,
    finishedAt: payload.finishedAt ?? payload.runFinishedAt,
    resultPreview: payload.resultPreview,
    failedNodeId: payload.failedNodeId,
    failedNodeIndex: payload.failedNodeIndex,
    sourceEventId: payload.sourceEventId ? String(payload.sourceEventId) : undefined
  }
}

const formatDuration = (start?: string, end?: string) => {
  if (!start) return '—'
  const s = new Date(start).getTime()
  const e = end ? new Date(end).getTime() : Date.now()
  const ms = Math.max(0, e - s)
  const sec = Math.floor(ms / 1000)
  const min = Math.floor(sec / 60)
  const rem = sec % 60
  if (min === 0) return `${rem}s`
  if (min < 60) return `${min}m ${rem}s`
  const hrs = Math.floor(min / 60)
  const mins = min % 60
  return `${hrs}h ${mins}m`
}

const formatAgo = (iso?: string) => {
  if (!iso) return 'just now'
  const diff = Date.now() - new Date(iso).getTime()
  if (diff < 0) return 'just now'
  const sec = Math.floor(diff / 1000)
  if (sec < 60) return `${sec}s ago`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m ago`
  const hrs = Math.floor(min / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

const summarizeOutput = (output: any) => {
  if (output == null) return ''
  if (typeof output === 'string') return output.length > 160 ? `${output.slice(0, 160)}…` : output
  try {
    const text = JSON.stringify(output)
    return text.length > 160 ? `${text.slice(0, 160)}…` : text
  } catch {
    return ''
  }
}

const statusLabel = (status?: RoutineRunStatus) => {
  switch (status) {
    case 'running':
      return 'Running'
    case 'paused':
      return 'Paused'
    case 'failed':
      return 'Failed'
    case 'succeeded':
      return 'Succeeded'
    case 'canceled':
      return 'Canceled'
    case 'queued':
    default:
      return 'Queued'
  }
}

const isIONode = (node: any) => {
  const type = typeof node?.type === 'string' ? node.type.toLowerCase() : ''
  const title = typeof node?.title === 'string' ? node.title.toLowerCase() : ''
  const id = typeof node?.id === 'string' ? node.id.toLowerCase() : ''
  const label = [type, title, id].join(' ')
  return type === 'input' || type === 'output' || label.startsWith('input') || label.startsWith('output')
}

const isIORunNode = (node: any) => {
  const id = typeof node?.nodeId === 'string' ? node.nodeId.toLowerCase() : ''
  return id.startsWith('input') || id.startsWith('output')
}

const RoutineRunMessage = ({
  event,
  nodes,
  routineStatus = 'idle',
  onEnsureRoutineLoaded,
  runDisabledReason
}: RoutineRunMessageProps) => {
  const payload = useMemo(() => parseRunPayload(event), [event])
  const runId = payload?.runId ?? ''
  const routineId = payload?.routineId
  const routineTitle = payload?.routineTitle ?? 'Untitled routine'
  const [expanded, setExpanded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hydratingRef = useRef(false)

  const runRecord = useRunStore(s => (runId ? s.runs[runId] : undefined))
  const upsertRun = useRunStore(s => s.upsertRun)
  const applyEvent = useRunStore(s => s.applyEvent)

  const router = useRouter()

  useEffect(() => {
    if (!routineId || !onEnsureRoutineLoaded) return
    if (nodes && nodes.length > 0) return
    onEnsureRoutineLoaded(routineId)
  }, [routineId, nodes, onEnsureRoutineLoaded])

  useEffect(() => {
    if (!runId) return
    if (runRecord) return
    const fallbackCreated = payload?.startedAt ?? payload?.finishedAt ?? event.createdAt
    upsertRun(
      {
        id: runId,
        routineId: routineId ?? '',
        threadId: event.threadId,
        status: payload?.status ?? 'queued',
        createdAt: fallbackCreated,
        startedAt: payload?.startedAt,
        finishedAt: payload?.finishedAt
      },
      []
    )
  }, [runId, runRecord, payload, upsertRun, event.threadId, event.createdAt, routineId])

  useEffect(() => {
    if (!runId) return
    if (hydratingRef.current) return
    const hasNodes = runRecord && Object.keys(runRecord.nodeRuns ?? {}).length > 0
    const hasTiming = !!runRecord?.run.finishedAt
    if (runRecord && hasNodes && hasTiming) return
    hydratingRef.current = true
    let canceled = false
    ;(async () => {
      try {
        const res = await getRun(runId)
        if (!canceled) {
          upsertRun(res.run, res.nodeRuns)
        }
      } catch (err: any) {
        if (!canceled) setError(err?.message ?? 'Failed to load run')
      } finally {
        hydratingRef.current = false
      }
    })()
    return () => {
      canceled = true
    }
  }, [runId, upsertRun, runRecord])

  const runStatus: RoutineRunStatus = runRecord?.run.status ?? payload?.status ?? 'queued'
  const startedAt = runRecord?.run.startedAt ?? payload?.startedAt ?? runRecord?.run.createdAt ?? event.createdAt
  const finishedAt = runRecord?.run.finishedAt ?? payload?.finishedAt

  useEffect(() => {
    if (!runId) return
    if (FINAL_STATUSES.includes(runStatus)) return
    const stop = subscribeRunEvents(runId, applyEvent)
    return () => stop()
  }, [runId, runStatus, applyEvent])

  const nodeRuns = useMemo(() => {
    if (!runRecord) return []
    return Object.values(runRecord.nodeRuns)
  }, [runRecord])

  const nodeById = useMemo(() => {
    const map: Record<string, any> = {}
    nodeRuns.forEach(n => {
      map[n.nodeId] = n
    })
    return map
  }, [nodeRuns])

  const nodeCount = useMemo(() => {
    if (payload?.nodeCount) return payload.nodeCount
    if (nodes && nodes.length > 0) return nodes.length
    return nodeRuns.length
  }, [nodes, nodeRuns.length, payload?.nodeCount])

  const completedCount = useMemo(() => {
    return nodeRuns.filter(n => n.status === 'succeeded').length
  }, [nodeRuns])

  const runningNodeId = useMemo(() => {
    const running = nodeRuns.find(n => n.status === 'running')
    if (running) return running.nodeId
    if (nodes && nodes.length > 0) {
      for (const n of nodes) {
        const st = n.id ? nodeById[n.id]?.status : null
        if (st !== 'succeeded') return n.id
      }
    }
    return undefined
  }, [nodeRuns, nodes, nodeById])

  const traceNodes: TraceNode[] = useMemo(() => {
    const filteredNodes = nodes?.filter(n => !isIONode(n)) ?? []
    const baseRuns = nodeRuns.filter(n => !isIORunNode(n))
    const base = filteredNodes.length > 0 ? filteredNodes : baseRuns.map(n => ({ id: n.nodeId, title: n.nodeId, type: 'node' }))
    return base.map((n, idx) => {
      const runNode = n.id ? nodeById[n.id] : undefined
      const status = (() => {
        if (runNode?.status) return runNode.status
        if (FINAL_STATUSES.includes(runStatus)) return 'skipped'
        return 'queued'
      })()
      const duration = runNode?.startedAt ? formatDuration(runNode.startedAt, runNode.finishedAt) : '—'
      return {
        id: n.id || `node_${idx}`,
        title: n.title?.trim() || n.id || `Node ${idx + 1}`,
        type: n.type,
        status,
        index: idx + 1,
        durationLabel: duration,
        startedAt: runNode?.startedAt,
        finishedAt: runNode?.finishedAt,
        output: runNode?.outputJson,
        input: runNode?.inputJson,
        logs: runNode?.logsJson,
        errorText: runNode?.errorText
      }
    })
  }, [nodes, nodeRuns, nodeById, runStatus])

  const runningNodeTitle = useMemo(() => {
    if (!runningNodeId) return ''
    const match = traceNodes.find(n => n.id === runningNodeId)
    return match?.title ?? runningNodeId
  }, [runningNodeId, traceNodes])

  const failedNode = traceNodes.find(n => n.status === 'failed')
  const latestOutputNode = useMemo(() => {
    const finished = nodeRuns
      .filter(n => n.status === 'succeeded' && n.outputJson !== undefined)
      .sort((a, b) => {
        const aTime = new Date(a.finishedAt ?? a.startedAt ?? '').getTime()
        const bTime = new Date(b.finishedAt ?? b.startedAt ?? '').getTime()
        return bTime - aTime
      })
    return finished[0]
  }, [nodeRuns])

  const resultPreview = useMemo(() => {
    if (runStatus === 'failed' && failedNode) {
      return `Failed at: ${failedNode.title} (node ${failedNode.index})`
    }
    if (runStatus === 'canceled') {
      return 'Run canceled before completion.'
    }
    if (payload?.resultPreview) return `Output: ${payload.resultPreview}`
    if (latestOutputNode) {
      const summary = summarizeOutput(latestOutputNode.outputJson)
      if (summary) return `Output: ${summary}`
    }
    if (runStatus === 'running') {
      return `${completedCount}/${nodeCount || '—'} nodes • ${formatDuration(startedAt)}`
    }
    return ''
  }, [runStatus, failedNode, payload?.resultPreview, latestOutputNode, completedCount, nodeCount, startedAt])

  const canCopy = !!resultPreview || !!latestOutputNode

  const copyOutput = async () => {
    if (!canCopy) return
    const text = resultPreview || summarizeOutput(latestOutputNode?.outputJson) || ''
    if (!text) return
    try {
      await navigator?.clipboard?.writeText(text)
    } catch {
      // ignore
    }
  }

  const handleOpenRoutine = () => {
    if (!routineId) return
    router.push(`/routine/${routineId}`)
  }

  const handleCancel = async () => {
    if (!runId || FINAL_STATUSES.includes(runStatus)) return
    try {
      const res = await cancelRun(runId)
      upsertRun(res.run, res.nodeRuns)
    } catch (err: any) {
      setError(err?.message ?? 'Failed to cancel run')
    }
  }

  const expandedNow = expanded
  const progressLabel =
    runStatus === 'running'
      ? `${completedCount}/${nodeCount || '—'} nodes • ${formatDuration(startedAt)}`
      : `${nodeCount || 0} nodes • ${formatDuration(startedAt, finishedAt)}`

  return (
    <div className={styles.wrapper}>
      <Frosted>
        <div className={styles.inner}>
          <div className={styles.header}>
            <div className={styles.titleBlock} onClick={() => setExpanded(v => !v)}>
              <div className={`${styles.status} ${styles[`status_${runStatus}`]}`}>{statusLabel(runStatus)}</div>
              <div className={styles.titleLine}>Routine: {routineTitle}</div>
              <div className={styles.metaLine}>
                <span>{progressLabel}</span>
                <span className={styles.dot}>•</span>
                <span>started {formatAgo(startedAt)}</span>
              </div>
            </div>
            <div className={styles.actions}>
              <button
                type='button'
                className={styles.iconButton}
                onClick={() => {
                  setExpanded(v => !v)
                }}
                aria-label={expanded ? 'Collapse run' : 'Expand run'}
              >
                <DownChevronIcon className={`${styles.chevron} ${expanded ? styles.chevronOpen : ''}`} />
              </button>
            <button type='button' className={styles.iconButton} onClick={handleOpenRoutine} aria-label='Open routine'>
              <TaskIcon className={styles.smallIcon} />
            </button>
            <button type='button' className={styles.iconButton} onClick={copyOutput} aria-label='Copy output'>
              Copy
            </button>
          </div>
          </div>

          <div className={styles.previewRow}>
            {runStatus === 'running' && runningNodeTitle && (
              <span className={styles.liveNow}>Now running: {runningNodeTitle}</span>
            )}
            {resultPreview && <span className={styles.preview}>{resultPreview}</span>}
          </div>

          {error && <div className={styles.error}>{error}</div>}
          {routineStatus === 'loading' && <div className={styles.hint}>Loading routine details…</div>}
          {routineStatus === 'error' && <div className={styles.error}>Failed to load routine.</div>}

          {expandedNow && (
            <div className={styles.expanded}>
              <div className={styles.traceHeader}>
                <div className={styles.traceTitle}>Execution trace</div>
                {!FINAL_STATUSES.includes(runStatus) && (
                  <div className={styles.liveBadge}>Live</div>
                )}
              </div>
              <RoutineRunTraceList nodes={traceNodes} />
            </div>
          )}

          <div className={styles.footer}>
            {!FINAL_STATUSES.includes(runStatus) && (
              <button type='button' className={styles.ghost} onClick={handleCancel}>
                Cancel run
              </button>
            )}
            {FINAL_STATUSES.includes(runStatus) && routineId && (
              <button
                type='button'
                className={styles.primary}
                disabled
                title='Runs are immutable in thread history'
              >
                Run complete
              </button>
            )}
          </div>
          {runDisabledReason && <div className={styles.error}>{runDisabledReason}</div>}
        </div>
      </Frosted>
    </div>
  )
}

export default RoutineRunMessage
