'use client'

import { DownChevronIcon, TaskIcon } from '@/components/icon/Icon'
import Frosted from '@/components/ui/frosted/Frosted'
import TaskRunTraceList, { TraceNode } from '@/components/thread/task-run/TaskRunTraceList'
import TaskRunValidationSummary from '@/components/thread/task-run/TaskRunValidationSummary'
import { ThreadEvent } from '@/lib/chat/types'
import { cancelRun, getRun, subscribeRunEvents } from '@/lib/task/runApi'
import { RunEvent, TaskRunStatus } from '@/lib/task/runTypes'
import { type TaskValidationResult } from '@/lib/task/validate'
import { useRunStore } from '@/store/run.store'
import { TaskRunMeta, useTaskCardStore } from '@/store/taskCard.store'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import styles from './TaskMessageCard.module.css'

type TaskMessageCardProps = {
  event: ThreadEvent
  taskId?: string
  taskTitle: string
  nodes?: any[]
  nodeCount?: number
  taskUpdatedAt?: string
  runs: TaskRunMeta[]
  expandedRunId?: string | null
  onExpandRun?: (runId: string | null) => void
  onRunTask?: () => void
  runPending?: boolean
  runDisabled?: boolean
  runLabel?: string
  runError?: string | null
  validationResult?: TaskValidationResult | null
  onOpenTask?: () => void
  onFocusNode?: (nodeId: string) => void
  onEnsureTaskLoaded?: (taskId: string) => void
}

type TaskRunEntryProps = {
  run: TaskRunMeta
  taskId?: string
  nodes?: any[]
  isLatest: boolean
  expanded: boolean
  onExpand: (runId: string) => void
  onCollapse: () => void
  onOpenTask?: () => void
}

const FINAL_RUN_STATUSES: TaskRunStatus[] = ['failed', 'succeeded', 'canceled']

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

const buildTraceNodes = (nodes: any[] | undefined, nodeRuns: any[], runStatus: TaskRunStatus): TraceNode[] => {
  const nodeById: Record<string, any> = {}
  nodeRuns.forEach(n => {
    nodeById[n.nodeId] = n
  })

  const base = nodes && nodes.length > 0 ? nodes : nodeRuns.map(n => ({ id: n.nodeId, title: n.nodeId, type: 'node' }))
  return base.map((n: any, idx: number) => {
    const runNode = n.id ? nodeById[n.id] : undefined
    const status = (() => {
      if (runNode?.status) return runNode.status
      if (FINAL_RUN_STATUSES.includes(runStatus)) return 'skipped'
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
}

const latestOutputText = (nodeRuns: any[]) => {
  const finished = nodeRuns
    .filter(n => n.status === 'succeeded' && n.outputJson !== undefined)
    .sort((a, b) => {
      const aTime = new Date(a.finishedAt ?? a.startedAt ?? '').getTime()
      const bTime = new Date(b.finishedAt ?? b.startedAt ?? '').getTime()
      return bTime - aTime
    })
  const node = finished[0]
  if (!node) return ''
  return summarizeOutput(node.outputJson)
}

const TaskRunEntry = ({
  run,
  taskId,
  nodes,
  isLatest,
  expanded,
  onExpand,
  onCollapse,
  onOpenTask
}: TaskRunEntryProps) => {
  const runRecord = useRunStore(s => (run.runId ? s.runs[run.runId] : undefined))
  const upsertRun = useRunStore(s => s.upsertRun)
  const applyEvent = useRunStore(s => s.applyEvent)
  const appendRunEvents = useTaskCardStore(s => s.appendRunEvents)
  const [error, setError] = useState<string | null>(null)
  const hydratingRef = useRef(false)
  const detailsRef = useRef<HTMLDivElement | null>(null)
  const [showJump, setShowJump] = useState(false)
  const [openNodeId, setOpenNodeId] = useState<string | null>(null)

  useEffect(() => {
    if (!run.runId) return
    if (runRecord) return
    const fallbackCreated = run.startedAt ?? run.finishedAt
    upsertRun(
      {
        id: run.runId,
        taskId: taskId ?? '',
        threadId: '',
        status: run.status ?? 'queued',
        createdAt: fallbackCreated ?? new Date().toISOString(),
        startedAt: run.startedAt,
        finishedAt: run.finishedAt
      },
      []
    )
  }, [run.runId, runRecord, run.startedAt, run.finishedAt, run.status, upsertRun, taskId])

  useEffect(() => {
    if (!run.runId) return
    if (hydratingRef.current) return
    const hasNodes = runRecord && Object.keys(runRecord.nodeRuns ?? {}).length > 0
    const hasTiming = !!runRecord?.run.finishedAt
    if (runRecord && hasNodes && hasTiming) return
    hydratingRef.current = true
    let canceled = false
    ;(async () => {
      try {
        const res = await getRun(run.runId)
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
  }, [run.runId, upsertRun, runRecord])

  const runStatus: TaskRunStatus = runRecord?.run.status ?? run.status ?? 'queued'
  const startedAt = runRecord?.run.startedAt ?? run.startedAt ?? runRecord?.run.createdAt
  const finishedAt = runRecord?.run.finishedAt ?? run.finishedAt

  useEffect(() => {
    if (!run.runId) return
    if (FINAL_RUN_STATUSES.includes(runStatus)) return
    const stop = subscribeRunEvents(run.runId, evt => {
      applyEvent(evt)
      appendRunEvents(run.runId, [evt as RunEvent])
    })
    return () => stop()
  }, [run.runId, runStatus, applyEvent, appendRunEvents])

  const nodeRuns = useMemo(() => {
    if (!runRecord) return []
    return Object.values(runRecord.nodeRuns)
  }, [runRecord])

  const nodeCount = useMemo(() => {
    if (nodes && nodes.length > 0) return nodes.length
    if (run.nodeCount) return run.nodeCount
    return nodeRuns.length
  }, [nodes, run.nodeCount, nodeRuns.length])

  const completedCount = useMemo(() => {
    return nodeRuns.filter(n => n.status === 'succeeded').length
  }, [nodeRuns])

  const traceNodes = useMemo(
    () => buildTraceNodes(nodes, nodeRuns, runStatus),
    [nodes, nodeRuns, runStatus]
  )

  const runningNodeTitle = useMemo(() => {
    const running = traceNodes.find(n => n.status === 'running')
    return running?.title
  }, [traceNodes])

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
    if (!expanded) return
    if (openNodeId) return
    const running = traceNodes.find(n => n.status === 'running')
    if (running) {
      setOpenNodeId(running.id)
      return
    }
    if (traceNodes.length > 0) {
      setOpenNodeId(traceNodes[0].id)
    }
  }, [expanded, openNodeId, traceNodes])

  const failedNode = traceNodes.find(n => n.status === 'failed')

  const resultPreview = useMemo(() => {
    if (runStatus === 'failed' && failedNode) {
      return `Failed at: ${failedNode.title} (node ${failedNode.index})`
    }
    if (runStatus === 'canceled') {
      return 'Run canceled before completion.'
    }
    if (run.resultPreview) return `Output: ${run.resultPreview}`
    const latest = latestOutputText(nodeRuns)
    if (latest) return `Output: ${latest}`
    if (runStatus === 'running') {
      return `${completedCount}/${nodeCount || '—'} nodes • ${formatDuration(startedAt)}`
    }
    return ''
  }, [runStatus, failedNode, run.resultPreview, nodeRuns, completedCount, nodeCount, startedAt])

  const progressLabel =
    runStatus === 'running'
      ? `${completedCount}/${nodeCount || '—'} nodes • ${formatDuration(startedAt)}`
      : `${nodeCount || 0} nodes • ${formatDuration(startedAt, finishedAt)}`

  const canCopy = !!resultPreview || nodeRuns.some(n => n.outputJson !== undefined)

  const copyOutput = async () => {
    if (!canCopy) return
    const text = run.resultPreview || latestOutputText(nodeRuns) || resultPreview
    if (!text) return
    try {
      await navigator?.clipboard?.writeText(text)
    } catch {
      // ignore
    }
  }

  const handleOpenTask = () => {
    if (!taskId || !onOpenTask) return
    onOpenTask()
  }

  const handleCancel = async () => {
    if (!run.runId || FINAL_RUN_STATUSES.includes(runStatus)) return
    try {
      const res = await cancelRun(run.runId)
      upsertRun(res.run, res.nodeRuns)
    } catch (err: any) {
      setError(err?.message ?? 'Failed to cancel run')
    }
  }

  return (
    <div className={styles.runEntry}>
      <div className={styles.runRow}>
        <div className={`${styles.statusDot} ${styles[`status_${runStatus}`]}`} />
        <div
          className={`${styles.runMain} ${isLatest ? styles.runMainActive : ''}`}
          onClick={() => {
            if (!isLatest) return
            expanded ? onCollapse() : onExpand(run.runId)
          }}
        >
          <div className={styles.runTitle}>
            <span>Run #{run.runNumber}</span>
            <span className={styles.dot}>•</span>
            <span>{statusLabel(runStatus)}</span>
          </div>
          <div className={styles.runMeta}>
            <span>{progressLabel}</span>
            <span className={styles.dot}>•</span>
            <span>started {formatAgo(startedAt)}</span>
          </div>
          {resultPreview && <div className={styles.preview}>{resultPreview}</div>}
          {runStatus === 'running' && runningNodeTitle && (
            <div className={styles.liveNow}>Now running: {runningNodeTitle}</div>
          )}
        </div>
        <div className={styles.runActions}>
          {canCopy && (
            <button type='button' className={styles.iconButton} onClick={copyOutput} aria-label='Copy output'>
              Copy
            </button>
          )}
          {isLatest && (
            <button
              type='button'
              className={styles.iconButton}
              onClick={() => (expanded ? onCollapse() : onExpand(run.runId))}
              aria-label={expanded ? 'Collapse run' : 'Expand run'}
            >
              <DownChevronIcon className={`${styles.chevron} ${expanded ? styles.chevronOpen : ''}`} />
            </button>
          )}
          {taskId && (
            <button type='button' className={styles.iconButton} onClick={handleOpenTask} aria-label='Open task'>
              <TaskIcon className={styles.smallIcon} />
            </button>
          )}
        </div>
      </div>

      {isLatest && expanded && (
      <div className={styles.runDetails} ref={detailsRef}>
        <div className={styles.traceHeader}>
          <div className={styles.traceTitle}>Execution trace</div>
          {!FINAL_RUN_STATUSES.includes(runStatus) && (
            <div className={styles.liveBadge}>Live</div>
          )}
        </div>
        <TaskRunTraceList
          nodes={traceNodes}
          expandedId={openNodeId}
          onToggle={id => {
            setOpenNodeId(prev => (prev === id ? null : id))
          }}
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
          <div className={styles.runFooter}>
            {!FINAL_RUN_STATUSES.includes(runStatus) && (
              <button type='button' className={styles.ghost} onClick={handleCancel}>
                Cancel run
              </button>
            )}
          </div>
          {error && <div className={styles.error}>{error}</div>}
        </div>
      )}
    </div>
  )
}

const TaskMessageCard = ({
  event,
  taskId,
  taskTitle,
  nodes,
  nodeCount,
  taskUpdatedAt,
  runs,
  expandedRunId,
  onExpandRun,
  onRunTask,
  runPending,
  runDisabled,
  runLabel,
  runError,
  validationResult,
  onOpenTask,
  onFocusNode,
  onEnsureTaskLoaded
}: TaskMessageCardProps) => {
  const router = useRouter()
  const [expandedOverride, setExpandedOverride] = useState<'open' | 'closed' | null>(null)
  const ensuredRef = useRef<string | null>(null)
  const runList = useMemo(() => runs.slice().sort((a, b) => (b.runNumber ?? 0) - (a.runNumber ?? 0)), [runs])
  const latestRun = runList[0]
  const latestRunRecord = useRunStore(s => (latestRun?.runId ? s.runs[latestRun.runId] : undefined))

  useEffect(() => {
    if (!taskId || !onEnsureTaskLoaded) return
    const alreadyEnsured = ensuredRef.current === taskId
    if (!alreadyEnsured) {
      ensuredRef.current = taskId
      onEnsureTaskLoaded(taskId)
    }
  }, [taskId, onEnsureTaskLoaded])

  const expanded = useMemo(() => {
    if (runPending) return true
    if (expandedOverride === 'open') return true
    if (expandedOverride === 'closed') return false
    return runList.length > 0
  }, [expandedOverride, runPending, runList.length])

  const toggleExpanded = () => {
    setExpandedOverride(prev => {
      if (prev === 'open') return 'closed'
      if (prev === 'closed') return 'open'
      return expanded ? 'closed' : 'open'
    })
  }

  const computedNodeCount = useMemo(() => {
    if (nodeCount) return nodeCount
    if (nodes && nodes.length > 0) return nodes.length
    return undefined
  }, [nodeCount, nodes])

  const lastUpdated = useMemo(() => taskUpdatedAt ?? event.createdAt, [taskUpdatedAt, event.createdAt])

  const validationErrors = validationResult && validationResult.errors.length > 0
  const ctaLabel = runPending ? 'Starting…' : runLabel ?? (runs.length > 0 ? 'Run again' : 'Run')
  const disableRun = runDisabled || runPending
  const latestRunStatus = latestRunRecord?.run.status ?? latestRun?.status

  const copyLatestOutput = async () => {
    if (!latestRun) return
    const nodeRuns = latestRunRecord ? Object.values(latestRunRecord.nodeRuns ?? {}) : []
    const text =
      latestRun.resultPreview ||
      latestOutputText(nodeRuns) ||
      summarizeOutput(nodeRuns.find(n => n.outputJson !== undefined)?.outputJson)
    if (!text) return
    try {
      await navigator?.clipboard?.writeText(text)
    } catch {
      // ignore
    }
  }

  const handleOpenTask = () => {
    if (onOpenTask) {
      onOpenTask()
      return
    }
    if (taskId) router.push(`/task/${taskId}`)
  }

  const handleExpandRun = (runId: string | null) => {
    if (runId) setExpandedOverride('open')
    onExpandRun?.(runId)
  }

  const metaLineParts = []
  if (computedNodeCount !== undefined) metaLineParts.push(`${computedNodeCount} nodes`)
  if (lastUpdated) metaLineParts.push(`last updated ${formatAgo(lastUpdated)}`)

  return (
    <div className={styles.wrapper}>
      <Frosted>
        <div className={styles.inner}>
          <div className={styles.header}>
            <div className={styles.headerLeft} onClick={toggleExpanded}>
              <div className={styles.titleLine}>Task: {taskTitle || 'Untitled task'}</div>
              <div className={styles.metaLine}>
                {metaLineParts.map((part, idx) => (
                  <span key={`${part}-${idx}`} className={styles.metaPart}>
                    {part}
                    {idx < metaLineParts.length - 1 && <span className={styles.dot}>•</span>}
                  </span>
                ))}
              </div>
            </div>
            <div className={styles.actions}>
              {latestRun && (
                <button
                  type='button'
                  className={styles.iconButton}
                  onClick={copyLatestOutput}
                  aria-label='Copy latest output'
                  disabled={!latestRunStatus}
                >
                  Copy
                </button>
              )}
              {taskId && (
                <button type='button' className={styles.iconButton} onClick={handleOpenTask} aria-label='Open task'>
                  <TaskIcon className={styles.smallIcon} />
                </button>
              )}
              <button
                type='button'
                className={styles.iconButton}
                onClick={toggleExpanded}
                aria-label={expanded ? 'Collapse task' : 'Expand task'}
              >
                <DownChevronIcon className={`${styles.chevron} ${expanded ? styles.chevronOpen : ''}`} />
              </button>
            </div>
          </div>

          <div className={styles.ctaRow}>
            {onRunTask && (
              <button
                type='button'
                className={styles.primary}
                onClick={onRunTask}
                disabled={disableRun}
                title={runDisabled && validationErrors ? 'Fix validation errors to run this task' : undefined}
              >
                {ctaLabel}
              </button>
            )}
            {runError && <div className={styles.error}>{runError}</div>}
          </div>

          {validationErrors && validationResult && (
            <div className={styles.validationRow}>
              <TaskRunValidationSummary
                result={validationResult}
                onOpenTask={handleOpenTask}
                onFocusNode={onFocusNode}
              />
            </div>
          )}

          {expanded && (
            <div className={styles.runsSection}>
              <div className={styles.runsHeader}>
                <div className={styles.runsTitle}>Runs</div>
                {latestRunStatus && (
                  <div className={`${styles.statusPill} ${styles[`status_${latestRunStatus}`]}`}>
                    {statusLabel(latestRunStatus)}
                  </div>
                )}
              </div>
              {runList.length === 0 && <div className={styles.empty}>No runs yet. Start one to see progress.</div>}
              {runList.map((run, idx) => (
                <TaskRunEntry
                  key={run.runId}
                  run={run}
                  taskId={taskId}
                  nodes={nodes}
                  isLatest={idx === 0}
                  expanded={expandedRunId ? expandedRunId === run.runId : idx === 0}
                  onExpand={runId => handleExpandRun(runId)}
                  onCollapse={() => handleExpandRun(null)}
                  onOpenTask={handleOpenTask}
                />
              ))}
            </div>
          )}
        </div>
      </Frosted>
    </div>
  )
}

export default TaskMessageCard
