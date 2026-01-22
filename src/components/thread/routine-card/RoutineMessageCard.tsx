'use client'

import { TaskIcon } from '@/components/icon/Icon'
import ChatMessage from '@/components/thread/ChatMessage'
import RoutineRunValidationSummary from '@/components/thread/routine-run/RoutineRunValidationSummary'
import { ThreadEvent } from '@/lib/chat/types'
import { type RoutineValidationResult } from '@/lib/routine/validate'
import { RoutineRunMeta } from '@/store/routineCard.store'
import { useEffect, useMemo, useRef } from 'react'
import styles from './RoutineMessageCard.module.css'

type RoutineMessageCardProps = {
  event: ThreadEvent
  routineId?: string
  routineTitle: string
  nodes?: any[]
  nodeCount?: number
  routineUpdatedAt?: string
  runs: RoutineRunMeta[]
  onRunRoutine?: () => void
  runPending?: boolean
  runDisabled?: boolean
  runLabel?: string
  runError?: string | null
  validationResult?: RoutineValidationResult | null
  onOpenRoutine?: () => void
  onFocusNode?: (nodeId: string) => void
  onEnsureRoutineLoaded?: (routineId: string) => void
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

const RoutineMessageCard = ({
  event,
  routineId,
  routineTitle,
  nodes,
  nodeCount,
  routineUpdatedAt,
  runs,
  onRunRoutine,
  runPending,
  runDisabled,
  runLabel,
  runError,
  validationResult,
  onOpenRoutine,
  onFocusNode,
  onEnsureRoutineLoaded
}: RoutineMessageCardProps) => {
  const ensuredRef = useRef<string | null>(null)

  useEffect(() => {
    if (!routineId || !onEnsureRoutineLoaded) return
    const alreadyEnsured = ensuredRef.current === routineId
    if (!alreadyEnsured) {
      ensuredRef.current = routineId
      onEnsureRoutineLoaded(routineId)
    }
  }, [routineId, onEnsureRoutineLoaded])

  const computedNodeCount = useMemo(() => {
    if (nodeCount) return nodeCount
    if (nodes && nodes.length > 0) return nodes.length
    return undefined
  }, [nodeCount, nodes])

  const lastUpdated = useMemo(() => routineUpdatedAt ?? event.createdAt, [routineUpdatedAt, event.createdAt])
  const validationErrors = validationResult && validationResult.errors.length > 0
  const ctaLabel = runPending ? 'Starting…' : runLabel ?? 'Run'
  const canRun = !!onRunRoutine && runs.length === 0

  const metaParts: string[] = []
  if (computedNodeCount !== undefined) metaParts.push(`${computedNodeCount} nodes`)
  if (lastUpdated) metaParts.push(`updated ${formatAgo(lastUpdated)}`)

  const meta = (
    <div className={styles.metaRow}>
      <span className={styles.metaLabel}>Routine</span>
      <span className={styles.routineName}>{routineTitle || 'Untitled routine'}</span>
      {metaParts.map((part, idx) => (
        <span key={`${part}-${idx}`} className={styles.metaPart}>
          <span className={styles.dot}>•</span>
          {part}
        </span>
      ))}
    </div>
  )

  return (
    <ChatMessage
      role='routine'
      rowClassName={styles.compactRow}
      meta={meta}
      actions={
        <div className={styles.inlineActions}>
          {routineId && (
            <button type='button' className={styles.iconAction} onClick={onOpenRoutine} aria-label='Open routine'>
              <TaskIcon className={styles.smallIcon} />
            </button>
          )}
        </div>
      }
    >
      {canRun && (
        <div className={styles.ctaRow}>
          <button
            type='button'
            className={styles.runButton}
            onClick={onRunRoutine}
            disabled={runDisabled || runPending}
            title={runDisabled && validationErrors ? 'Fix validation errors to run this routine' : undefined}
          >
            {ctaLabel}
          </button>
          {runError && <div className={styles.error}>{runError}</div>}
        </div>
      )}

      {!canRun && runs.length > 0 && (
        <div className={styles.hint}>Run started for this routine. See transcript below.</div>
      )}
      {runError && !canRun && <div className={styles.error}>{runError}</div>}

      {validationErrors && validationResult && (
        <div className={styles.validationRow}>
          <RoutineRunValidationSummary
            result={validationResult}
            onOpenRoutine={onOpenRoutine}
            onFocusNode={onFocusNode}
          />
        </div>
      )}
    </ChatMessage>
  )
}

export default RoutineMessageCard
