'use client'

import { TaskIcon } from '@/components/icon/Icon'
import ChatMessage from '@/components/thread/ChatMessage'
import CopyIconButton from '@/components/thread/CopyIconButton'
import RoutineRunTraceList, { TraceNode } from '@/components/thread/routine-run/RoutineRunTraceList'
import { RoutineRunEventPayload, ThreadEvent } from '@/lib/chat/types'
import { cancelRun, getRun, subscribeRunEvents } from '@/lib/routine/runApi'
import { extractDetailsPayload, extractDisplayText } from '@/lib/routine/runOutput'
import { RoutineRunStatus, RunEvent } from '@/lib/routine/runTypes'
import { useRoutineCardStore } from '@/store/routineCard.store'
import { useRunStore } from '@/store/run.store'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import bubbleStyles from '../ChatBubble.module.css'
import styles from './RoutineRunTranscript.module.css'

type RoutineNodeSummary = { id: string; type?: string; title?: string }

type RoutineRunTranscriptProps = {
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

const statusLabel = (status?: RoutineRunStatus) => {
  switch (status) {
    case 'running':
      return 'Running'
    case 'paused':
      return 'Paused'
    case 'failed':
      return 'Failed'
    case 'succeeded':
      return 'Done'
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

const buildTraceNodes = (nodes: any[] | undefined, nodeRuns: any[], runStatus: RoutineRunStatus): TraceNode[] => {
  const nodeById: Record<string, any> = {}
  nodeRuns.forEach(n => {
    nodeById[n.nodeId] = n
  })

  const filteredNodes = nodes?.filter(n => !isIONode(n)) ?? []
  const baseRuns = nodeRuns.filter(n => !isIORunNode(n))
  const base = filteredNodes.length > 0 ? filteredNodes : baseRuns.map(n => ({ id: n.nodeId, title: n.nodeId, type: 'node' }))
  return base.map((n: any, idx: number) => {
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
}

const latestOutputNode = (nodeRuns: any[]) => {
  const finished = nodeRuns
    .filter(n => n.status === 'succeeded' && n.outputJson !== undefined)
    .sort((a, b) => {
      const aTime = new Date(a.finishedAt ?? a.startedAt ?? '').getTime()
      const bTime = new Date(b.finishedAt ?? b.startedAt ?? '').getTime()
      return bTime - aTime
    })
  return finished[0]
}

const buildOutputText = (value: unknown) => {
  if (Array.isArray(value)) {
    const parts = value.map(extractDisplayText).filter(Boolean)
    if (parts.length === 0) return ''
    if (parts.length === 1) return parts[0]
    return parts.join('\n\n---\n\n')
  }
  return extractDisplayText(value)
}

const RoutineRunTranscript = ({
  event,
  nodes,
  routineStatus = 'idle',
  onEnsureRoutineLoaded,
  runDisabledReason
}: RoutineRunTranscriptProps) => {
  const payload = useMemo(() => parseRunPayload(event), [event])
  const runId = payload?.runId ?? ''
  const routineId = payload?.routineId
  const routineTitle = payload?.routineTitle ?? 'Untitled routine'
  const [expanded, setExpanded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hydratingRef = useRef(false)
  const router = useRouter()

  const runRecord = useRunStore(s => (runId ? s.runs[runId] : undefined))
  const upsertRun = useRunStore(s => s.upsertRun)
  const applyEvent = useRunStore(s => s.applyEvent)

  const runEventsFromStore = useRoutineCardStore(
    useCallback(s => (runId ? s.runEventsByRunId[runId] : undefined), [runId])
  )
  const runEvents = useMemo(() => runEventsFromStore ?? [], [runEventsFromStore])
  const appendRunEvents = useRoutineCardStore(s => s.appendRunEvents)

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
  }, [runId, upsertRun, runRecord, payload, event.threadId, event.createdAt])

  const runStatus: RoutineRunStatus = runRecord?.run.status ?? payload?.status ?? 'queued'
  const startedAt = runRecord?.run.startedAt ?? payload?.startedAt ?? runRecord?.run.createdAt ?? event.createdAt
  const finishedAt = runRecord?.run.finishedAt ?? payload?.finishedAt

  useEffect(() => {
    if (!runId) return
    if (FINAL_STATUSES.includes(runStatus)) return
    const stop = subscribeRunEvents(runId, evt => {
      applyEvent(evt)
      appendRunEvents(runId, [evt as RunEvent])
    })
    return () => stop()
  }, [runId, runStatus, applyEvent, appendRunEvents])

  useEffect(() => {
    setExpanded(false)
  }, [runId])

  const nodeRuns = useMemo(() => {
    if (!runRecord) return []
    return Object.values(runRecord.nodeRuns)
  }, [runRecord])

  const nodeCount = useMemo(() => {
    if (payload?.nodeCount) return payload.nodeCount
    if (nodes && nodes.length > 0) return nodes.length
    return nodeRuns.length
  }, [nodes, nodeRuns, payload?.nodeCount])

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

  const failedNode = traceNodes.find(n => n.status === 'failed')
  const latestOutput = useMemo(() => latestOutputNode(nodeRuns), [nodeRuns])

  const resultPreview = useMemo(() => {
    if (runStatus === 'failed' && failedNode) {
      return `Failed at: ${failedNode.title}${failedNode.errorText ? ` — ${failedNode.errorText}` : ''}`
    }
    if (runStatus === 'canceled') {
      return 'Run canceled before completion.'
    }
    if (payload?.resultPreview) return payload.resultPreview
    if (runStatus === 'running') {
      return ''
    }
    return ''
  }, [runStatus, failedNode, payload?.resultPreview])

  const outputValue = useMemo(() => {
    if (latestOutput?.outputJson !== undefined) return latestOutput.outputJson
    if (payload?.resultPreview !== undefined) return payload.resultPreview
    return undefined
  }, [latestOutput, payload?.resultPreview])

  const displayText = useMemo(() => buildOutputText(outputValue), [outputValue])

  const progressLabel =
    runStatus === 'running'
      ? `${completedCount}/${nodeCount || '—'} nodes • ${formatDuration(startedAt)}`
      : `${nodeCount || 0} nodes • ${formatDuration(startedAt, finishedAt)}`

  const statusLines = useMemo(() => {
    const labelForNode = (nodeId?: string) => {
      if (!nodeId) return 'Node'
      return traceNodes.find(n => n.id === nodeId)?.title || nodeId
    }
    const describe = (evt: RunEvent) => {
      switch (evt.event) {
        case 'run.started':
          return 'Run started'
        case 'run.succeeded':
          return 'Run succeeded'
        case 'run.failed':
          return 'Run failed'
        case 'node.started':
          return `Running ${labelForNode(evt.nodeId)}…`
        case 'node.completed':
          return `Finished ${labelForNode(evt.nodeId)}`
        case 'node.failed':
          return `Failed ${labelForNode(evt.nodeId)}${(evt.payload as any)?.error ? `: ${(evt.payload as any).error}` : ''}`
        case 'node.log': {
          const logs = Array.isArray((evt.payload as any)?.logs) ? (evt.payload as any).logs : []
          const line = logs[logs.length - 1]
          return line ? `${labelForNode(evt.nodeId)}: ${line}` : null
        }
        default:
          return null
      }
    }
    return runEvents
      .map(describe)
      .filter((v): v is string => !!v)
      .slice(-4)
  }, [runEvents, traceNodes])

  const copyText = displayText || resultPreview || ''
  const canCopy = !!copyText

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

  const inputEntries = useMemo(() => {
    const byId: Record<string, string> = {}
    nodeRuns.forEach(n => {
      if (n.inputJson === undefined) return
      const label = traceNodes.find(t => t.id === n.nodeId)?.title || n.nodeId
      byId[label] = JSON.stringify(n.inputJson, null, 2)
    })
    return Object.entries(byId).map(([label, value]) => ({ label, value }))
  }, [nodeRuns, traceNodes])

  const outputContent = displayText || resultPreview
  const rawDetails = extractDetailsPayload(outputValue)
  const promptText =
    rawDetails && typeof rawDetails === 'object' && typeof (rawDetails as any).prompt === 'string'
      ? (rawDetails as any).prompt
      : null

  return (
    <div className={bubbleStyles.copyWrapper}>
      <ChatMessage
        role='system'
        rowClassName={styles.compactRow}
        meta={
          <span className={styles.metaLine}>
            <span className={styles.metaRoutine}>Routine {routineTitle}</span>
            <span className={styles.dot}>•</span>
            <span className={`${styles.statusLabel} ${styles[`status_${runStatus}`]}`}>{statusLabel(runStatus)}</span>
            <span className={styles.dot}>•</span>
            <span>{formatAgo(startedAt)}</span>
          </span>
        }
        content={
          <div className={styles.metaBody}>
            <div className={styles.subtle}>{progressLabel}</div>
            {runStatus === 'running' && runningNodeTitle && (
              <div className={styles.liveLine}>Running {runningNodeTitle}…</div>
            )}
            {runStatus === 'queued' && <div className={styles.subtle}>Queued…</div>}
            {runStatus === 'paused' && <div className={styles.subtle}>Paused</div>}
          </div>
        }
        actions={
          <div className={styles.actions}>
            <button
              type='button'
              className={styles.actionButton}
              onClick={() => setExpanded(v => !v)}
              aria-label={expanded ? 'Hide details' : 'Show details'}
            >
              {expanded ? 'Hide details' : 'Details'}
            </button>
            {!FINAL_STATUSES.includes(runStatus) && (
              <button type='button' className={styles.actionButton} onClick={handleCancel}>
                Cancel
              </button>
            )}
            {routineId && (
              <button type='button' className={styles.iconAction} onClick={handleOpenRoutine} aria-label='Open routine'>
                <TaskIcon className={styles.smallIcon} />
              </button>
            )}
          </div>
        }
      >
        {error && <div className={styles.error}>{error}</div>}
        {routineStatus === 'loading' && <div className={styles.subtle}>Loading routine details…</div>}
        {routineStatus === 'error' && <div className={styles.error}>Failed to load routine.</div>}
        {runDisabledReason && <div className={styles.error}>{runDisabledReason}</div>}
        {expanded && (
          <div className={styles.details}>
            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>Inputs snapshot</div>
              {inputEntries.length === 0 && <div className={styles.subtle}>No captured inputs.</div>}
              {inputEntries.length > 0 && (
                <div className={styles.inputList}>
                  {inputEntries.map(entry => (
                    <div key={entry.label} className={styles.inputRow}>
                      <div className={styles.inputLabel}>{entry.label}</div>
                      <pre className={styles.inputValue}>{entry.value}</pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>Raw output</div>
              {rawDetails === undefined && <div className={styles.subtle}>No output recorded.</div>}
              {rawDetails !== undefined && (
                <pre className={styles.inputValue}>{JSON.stringify(rawDetails, null, 2)}</pre>
              )}
            </div>
            {promptText && (
              <div className={styles.detailSection}>
                <div className={styles.detailTitle}>Prompt</div>
                <pre className={styles.inputValue}>{promptText}</pre>
              </div>
            )}
            <div className={styles.detailSection}>
              <div className={styles.detailTitle}>Node outputs</div>
              <RoutineRunTraceList nodes={traceNodes} />
            </div>
          </div>
        )}

        <div className={styles.executionStack}>
          {runStatus === 'running' && statusLines.length === 0 && (
            <div className={styles.executionLine}>Running…</div>
          )}
          {runStatus === 'running' &&
            statusLines.map((line, idx) => (
              <div key={`${runId}-status-${idx}`} className={styles.executionLine}>
                {line}
              </div>
            ))}

          {outputContent && <div className={styles.outputText}>{outputContent}</div>}
        </div>
      </ChatMessage>
      <CopyIconButton
        getText={() => copyText}
        isVisible={canCopy}
        visibleKey={`${runId}_${runStatus}`}
        ariaLabel='Copy output'
      />
    </div>
  )
}

export default RoutineRunTranscript
