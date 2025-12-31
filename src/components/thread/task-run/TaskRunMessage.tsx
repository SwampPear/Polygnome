'use client'

import Frosted from '@/components/ui/frosted/Frosted'
import { DownChevronIcon, TaskIcon } from '@/components/icon/Icon'
import { cancelRun, getRun, subscribeRunEvents } from '@/lib/task/runApi'
import type { TaskRunStatus } from '@/lib/task/runTypes'
import type { ThreadEvent, TaskRunEventPayload } from '@/lib/chat/types'
import { useRunStore } from '@/store/run.store'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import TaskRunTraceList, { TraceNode } from './TaskRunTraceList'
import styles from './TaskRunMessage.module.css'

type TaskNodeSummary = { id: string; type?: string; title?: string }

type TaskRunMessageProps = {
  event: ThreadEvent
  runOrder?: number
  nodes?: TaskNodeSummary[]
  taskStatus?: 'idle' | 'loading' | 'error'
  onEnsureTaskLoaded?: (taskId: string) => void
  onRunAgain?: (taskId: string, taskTitle: string, sourceEventId?: string) => void
  runDisabledReason?: string
}

const FINAL_STATUSES: TaskRunStatus[] = ['failed', 'succeeded', 'canceled']

const parseRunPayload = (event: ThreadEvent): TaskRunEventPayload | null => {
  if (event.type !== 'task_run') return null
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
    taskId: payload.taskId ? String(payload.taskId) : undefined,
    taskTitle: payload.taskTitle,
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

const statusLabel = (status?: TaskRunStatus) => {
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

const TaskRunMessage = ({
  event,
  runOrder,
  nodes,
  taskStatus = 'idle',
  onEnsureTaskLoaded,
  onRunAgain,
  runDisabledReason
}: TaskRunMessageProps) => {
  const payload = useMemo(() => parseRunPayload(event), [event])
  const runId = payload?.runId ?? ''
  const taskId = payload?.taskId
  const taskTitle = payload?.taskTitle ?? 'Untitled task'
  const [expanded, setExpanded] = useState(false)
  const [showInputs, setShowInputs] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [openNodeId, setOpenNodeId] = useState<string | null>(null)
  const hydratingRef = useRef(false)
  const detailsRef = useRef<HTMLDivElement | null>(null)
  const [showJump, setShowJump] = useState(false)

  const runRecord = useRunStore(s => (runId ? s.runs[runId] : undefined))
  const upsertRun = useRunStore(s => s.upsertRun)
  const applyEvent = useRunStore(s => s.applyEvent)

  const router = useRouter()

  useEffect(() => {
    if (!taskId || !onEnsureTaskLoaded) return
    if (nodes && nodes.length > 0) return
    onEnsureTaskLoaded(taskId)
  }, [taskId, nodes, onEnsureTaskLoaded])

  useEffect(() => {
    if (!runId) return
    if (runRecord) return
    const fallbackCreated = payload?.startedAt ?? payload?.finishedAt ?? event.createdAt
    upsertRun(
      {
        id: runId,
        taskId: taskId ?? '',
        threadId: event.threadId,
        status: payload?.status ?? 'queued',
        createdAt: fallbackCreated,
        startedAt: payload?.startedAt,
        finishedAt: payload?.finishedAt
      },
      []
    )
  }, [runId, runRecord, payload, upsertRun, event.threadId, event.createdAt, taskId])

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

  const runStatus: TaskRunStatus = runRecord?.run.status ?? payload?.status ?? 'queued'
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

  useEffect(() => {
    const el = detailsRef.current
    if (!el) return
    const onScroll = () => {
      const delta = el.scrollHeight - (el.scrollTop + el.clientHeight)
      setShowJump(delta > 120)
    }
    onScroll()
    el.addEventListener('scroll', onScroll)
    return () => el.removeEventListener('scroll', onScroll)
  }, [expanded])

  useEffect(() => {
    const el = detailsRef.current
    if (!el) return
    if (!expanded) return
    const delta = el.scrollHeight - (el.scrollTop + el.clientHeight)
    setShowJump(delta > 120)
  }, [nodeRuns, expanded])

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
    const base = nodes && nodes.length > 0 ? nodes : nodeRuns.map(n => ({ id: n.nodeId, title: n.nodeId, type: 'node' }))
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

  useEffect(() => {
    if (!expanded) return
    if (openNodeId) return
    if (runningNodeId) {
      setOpenNodeId(runningNodeId)
      return
    }
    if (traceNodes.length > 0) {
      setOpenNodeId(traceNodes[0].id)
    }
  }, [expanded, runningNodeId, traceNodes, openNodeId])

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

  const handleOpenTask = () => {
    if (!taskId) return
    router.push(`/task/${taskId}`)
  }

  const handleRunAgain = () => {
    if (!taskId || !onRunAgain) return
    onRunAgain(taskId, taskTitle, payload?.sourceEventId ?? event.id)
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
              <div className={styles.titleLine}>Task: {taskTitle}</div>
              <div className={styles.metaLine}>
                <span>Run #{runOrder ?? '—'}</span>
                <span className={styles.dot}>•</span>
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
              <button
                type='button'
                className={styles.iconButton}
                onClick={() => {
                  setExpanded(true)
                  setShowInputs(true)
                }}
                aria-label='View inputs'
              >
                <TaskIcon className={styles.smallIcon} />
              </button>
              <button type='button' className={styles.iconButton} onClick={copyOutput} aria-label='Copy output'>
                Copy
              </button>
              <button type='button' className={styles.iconButton} onClick={handleOpenTask} aria-label='Open task'>
                Open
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
          {taskStatus === 'loading' && <div className={styles.hint}>Loading task details…</div>}
          {taskStatus === 'error' && <div className={styles.error}>Failed to load task.</div>}

          {expandedNow && (
            <div className={styles.expanded} ref={detailsRef}>
              <div className={styles.traceHeader}>
                <div className={styles.traceTitle}>Execution trace</div>
                {!FINAL_STATUSES.includes(runStatus) && (
                  <div className={styles.liveBadge}>Live</div>
                )}
              </div>
              <TaskRunTraceList
                nodes={traceNodes}
                expandedId={expanded ? openNodeId : null}
                onToggle={id => {
                  setExpanded(true)
                  setOpenNodeId(prev => (prev === id ? null : id))
                }}
                forceShowInputs={showInputs}
                onCopyError={text => {
                  if (!text) return
                  void navigator?.clipboard?.writeText(text)
                }}
              />
              {showJump && (
                <button
                  type='button'
                  className={styles.jump}
                  onClick={() => {
                    const el = detailsRef.current
                    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
                  }}
                >
                  Jump to live
                </button>
              )}
            </div>
          )}

          <div className={styles.footer}>
            {!FINAL_STATUSES.includes(runStatus) && (
              <button type='button' className={styles.ghost} onClick={handleCancel}>
                Cancel run
              </button>
            )}
            {FINAL_STATUSES.includes(runStatus) && taskId && (
              <button
                type='button'
                className={styles.primary}
                onClick={handleRunAgain}
                disabled={!!runDisabledReason}
                title={runDisabledReason || undefined}
              >
                Run again
              </button>
            )}
          </div>
          {runDisabledReason && <div className={styles.error}>{runDisabledReason}</div>}
        </div>
      </Frosted>
    </div>
  )
}

export default TaskRunMessage
