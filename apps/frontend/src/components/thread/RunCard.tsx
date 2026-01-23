'use client'

import { cancelRun, getRun, pauseRun, resumeRun, startRun, subscribeRunEvents } from '@/lib/routine/runApi'
import { NodeRun, RoutineRun } from '@/lib/routine/runTypes'
import { validateRoutine } from '@/lib/routine/validate'
import { useRunStore } from '@/store/run.store'
import { useEffect, useMemo, useRef, useState } from 'react'
import styles from './RunCard.module.css'

type RoutineNodeSummary = { id: string; type?: string; title?: string }

type RunCardProps = {
  threadId: string
  routineId?: string
  routineTitle: string
  nodes?: RoutineNodeSummary[]
  routineStatus?: 'idle' | 'loading' | 'error'
  onEnsureRoutineLoaded?: (routineId: string) => void
  selectionSeq?: number
}

const FINAL_STATUSES: RoutineRun['status'][] = ['failed', 'succeeded', 'canceled']

const RunCard = ({
  threadId,
  routineId,
  routineTitle,
  nodes,
  routineStatus = 'idle',
  onEnsureRoutineLoaded,
  selectionSeq
}: RunCardProps) => {
  const selectionKey = routineId ? `sel:${threadId}:${routineId}:${selectionSeq ?? 'na'}` : ''
  const storageKey = selectionKey ? `run:last:${selectionKey}` : ''
  const hydratingRef = useRef(false)
  const ensuredRoutineRef = useRef(false)
  const [action, setAction] = useState<'idle' | 'starting' | 'pausing' | 'resuming' | 'canceling'>('idle')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    ensuredRoutineRef.current = false
  }, [routineId])

  const latestRunId = useRunStore(s =>
    selectionKey
      ? s.latestBySelection[selectionKey]
      : routineId
        ? s.latestByRoutine[`${threadId}:${routineId}`]
        : undefined
  )
  const runRecord = useRunStore(s => (latestRunId ? s.runs[latestRunId] : undefined))
  const upsertRun = useRunStore(s => s.upsertRun)
  const applyEvent = useRunStore(s => s.applyEvent)
  const setLatestForRoutine = useRunStore(s => s.setLatestForRoutine)
  const setLatestForSelection = useRunStore(s => s.setLatestForSelection)

  const run = runRecord?.run
  const nodeRuns = useMemo(() => {
    if (!runRecord) return []
    return Object.values(runRecord.nodeRuns)
  }, [runRecord])

  useEffect(() => {
    if (!routineId || !threadId || !storageKey) return
    if (latestRunId || hydratingRef.current) return
    if (typeof window === 'undefined') return
    const cached = localStorage.getItem(storageKey)
    if (!cached) return

    hydratingRef.current = true
    let canceled = false
    ;(async () => {
      try {
        const res = await getRun(cached)
        if (canceled) return
        upsertRun(res.run, res.nodeRuns)
        setLatestForRoutine(threadId, res.run.routineId || routineId, res.run.id)
        if (selectionKey) setLatestForSelection(selectionKey, res.run.id)
      } catch {
        if (!canceled) localStorage.removeItem(storageKey)
      } finally {
        hydratingRef.current = false
      }
    })()

    return () => {
      canceled = true
    }
  }, [routineId, threadId, storageKey, latestRunId, upsertRun, setLatestForRoutine])

  useEffect(() => {
    if (!latestRunId) return
    const stop = subscribeRunEvents(latestRunId, applyEvent)
    return () => stop()
  }, [latestRunId, applyEvent])

  useEffect(() => {
    if (!run || !storageKey) return
    if (FINAL_STATUSES.includes(run.status)) {
      if (typeof window !== 'undefined') localStorage.removeItem(storageKey)
    } else if (typeof window !== 'undefined') {
      localStorage.setItem(storageKey, run.id)
    }
  }, [run, storageKey])

  useEffect(() => {
    if (!routineId || !onEnsureRoutineLoaded) return
    if (ensuredRoutineRef.current && nodes && nodes.length > 0) return
    if (!nodes || nodes.length === 0) {
      ensuredRoutineRef.current = true
      onEnsureRoutineLoaded(routineId)
    }
  }, [routineId, nodes, onEnsureRoutineLoaded])

  const statusLabel = (() => {
    if (!run) return 'Not started'
    switch (run.status) {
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
      default:
        return 'Queued'
    }
  })()

  const nodeStatuses = useMemo(() => {
    const byId: Record<string, NodeRun> = {}
    nodeRuns.forEach(n => {
      byId[n.nodeId] = n
    })
    return byId
  }, [nodeRuns])

  const totalNodes = nodes?.length ?? nodeRuns.length
  const completedNodes = (nodes ?? nodeRuns).filter(n => {
    const nodeId = 'nodeId' in n ? (n as any).nodeId : (n as RoutineNodeSummary).id
    return nodeId ? nodeStatuses[nodeId]?.status === 'succeeded' : false
  }).length

  const currentNodeId = useMemo(() => {
    if (!nodes || nodes.length === 0) return nodeRuns.find(n => n.status === 'running')?.nodeId
    for (const n of nodes) {
      const st = n.id ? nodeStatuses[n.id]?.status : undefined
      if (st !== 'succeeded') return n.id
    }
    return nodes[0]?.id
  }, [nodes, nodeStatuses, nodeRuns])

  const lastError = useMemo(() => {
    const failed = nodeRuns.find(n => n.status === 'failed')
    return failed?.errorText ?? null
  }, [nodeRuns])

  const validation = useMemo(() => validateRoutine(nodes as any ?? [], []), [nodes])

  const disabled = action !== 'idle'
  const hasExistingRun = !!latestRunId
  const invalidRoutine = routineStatus !== 'loading' && validation && validation.errors.length > 0
  const validationErrorText = invalidRoutine
    ? validation.errors.map((e) => e.message).join(' · ') || 'Fix validation errors to run this routine.'
    : ''
  const startEnabled = !!routineId && !!threadId && !disabled && !hasExistingRun && !invalidRoutine
  const cardLocked = hasExistingRun
  const pauseEnabled = run?.status === 'running' && !disabled
  const resumeEnabled = run?.status === 'paused' && !disabled
  const cancelEnabled = !!run && !FINAL_STATUSES.includes(run.status) && !disabled

  const handleStart = async () => {
    if (!routineId || !threadId) return
    setError(null)
    setAction('starting')
    try {
      const res = await startRun(routineId, threadId)
      upsertRun(res.run, res.nodeRuns)
      setLatestForRoutine(threadId, routineId, res.run.id)
      if (selectionKey) setLatestForSelection(selectionKey, res.run.id)
      if (storageKey && typeof window !== 'undefined') localStorage.setItem(storageKey, res.run.id)
    } catch (err: any) {
      setError(err?.message ?? 'Failed to start run')
    } finally {
      setAction('idle')
    }
  }

  const handlePause = async () => {
    if (!run) return
    setError(null)
    setAction('pausing')
    try {
      const res = await pauseRun(run.id)
      upsertRun(res.run, res.nodeRuns)
    } catch (err: any) {
      setError(err?.message ?? 'Failed to pause run')
    } finally {
      setAction('idle')
    }
  }

  const handleResume = async () => {
    if (!run) return
    setError(null)
    setAction('resuming')
    try {
      const res = await resumeRun(run.id)
      upsertRun(res.run, res.nodeRuns)
    } catch (err: any) {
      setError(err?.message ?? 'Failed to resume run')
    } finally {
      setAction('idle')
    }
  }

  const handleCancel = async () => {
    if (!run) return
    setError(null)
    setAction('canceling')
    try {
      const res = await cancelRun(run.id)
      upsertRun(res.run, res.nodeRuns)
    } catch (err: any) {
      setError(err?.message ?? 'Failed to cancel run')
    } finally {
      setAction('idle')
    }
  }

  const statusClass = run ? styles[`status_${run.status}`] ?? '' : ''

  return (
      <div className={`${styles.card} ${cardLocked ? styles.cardLocked : ''}`}>
        <div className={styles.header}>        
        <div className={styles.title}>{routineTitle || 'Untitled routine'}</div>
        <div className={`${styles.status} ${statusClass}`}>{statusLabel}</div>
      </div>

      {/*
      <div className={styles.metaRow}>
        <div className={styles.metaItem}>
          <div className={styles.metaLabel}>Progress</div>
          <div className={styles.metaValue}>
            {totalNodes ? `${completedNodes}/${totalNodes}` : '—'}
          </div>
        </div>
        <div className={styles.metaItem}>
          <div className={styles.metaLabel}>Current</div>
          <div className={styles.metaValue}>{currentNodeId || '—'}</div>
        </div>
      </div>
      */}

      {routineStatus === 'loading' && <div className={styles.hint}>Loading routine nodes…</div>}
      {routineStatus === 'error' && <div className={styles.error}>Failed to load routine nodes.</div>}

      <div className={styles.nodeList}>
        {(nodes ?? []).map((n, idx) => {
          const st = n.id ? nodeStatuses[n.id]?.status : undefined
          const badge = st ?? 'queued'
          return (
            <div key={n.id || idx} className={styles.nodeRow}>
              <div className={styles.nodeIndex}>{idx + 1}</div>
              <div className={styles.nodeMeta}>
                <div className={styles.nodeTitle}>{n.title?.trim() || n.id || 'Node'}</div>
                <div className={styles.nodeType}>{n.type || 'node'}</div>
              </div>
              <div className={`${styles.nodeStatus} ${styles[`node_${badge}`]}`}>{badge}</div>
            </div>
          )
        })}
        {(!nodes || nodes.length === 0) && (
          <div className={styles.hint}>No nodes yet.</div>
        )}
      </div>

      {invalidRoutine && (
        <div className={styles.hint}>
          {validationErrorText || 'Fix validation errors to run this routine.'}
        </div>
      )}

      <div className={styles.actions}>
        {!hasExistingRun && (
          <button
            className={styles.primary}
            type='button'
            onClick={handleStart}
            disabled={!startEnabled}
            title={invalidRoutine ? validationErrorText || 'Fix validation errors to run this routine' : undefined}
          >
            {action === 'starting' ? 'Starting…' : 'Run'}
          </button>
        )}
        <button className={styles.ghost} type='button' onClick={handlePause} disabled={!pauseEnabled || cardLocked}>
          {action === 'pausing' ? 'Pausing…' : 'Pause'}
        </button>
        <button className={styles.ghost} type='button' onClick={handleResume} disabled={!resumeEnabled || cardLocked}>
          {action === 'resuming' ? 'Resuming…' : 'Resume'}
        </button>
        <button className={styles.danger} type='button' onClick={handleCancel} disabled={!cancelEnabled || cardLocked}>
          {action === 'canceling' ? 'Canceling…' : 'Cancel'}
        </button>
      </div>

      {lastError && <div className={styles.error}>Last error: {lastError}</div>}
      {error && <div className={styles.error}>Action failed: {error}</div>}
    </div>
  )
}

export default RunCard
