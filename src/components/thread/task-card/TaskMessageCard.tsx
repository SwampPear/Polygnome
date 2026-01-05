'use client'

import { TaskIcon } from '@/components/icon/Icon'
import ChatMessage from '@/components/thread/ChatMessage'
import TaskRunValidationSummary from '@/components/thread/task-run/TaskRunValidationSummary'
import { ThreadEvent } from '@/lib/chat/types'
import { type TaskValidationResult } from '@/lib/task/validate'
import { TaskRunMeta } from '@/store/taskCard.store'
import { useEffect, useMemo, useRef } from 'react'
import styles from './TaskMessageCard.module.css'

type TaskMessageCardProps = {
  event: ThreadEvent
  taskId?: string
  taskTitle: string
  nodes?: any[]
  nodeCount?: number
  taskUpdatedAt?: string
  runs: TaskRunMeta[]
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

const TaskMessageCard = ({
  event,
  taskId,
  taskTitle,
  nodes,
  nodeCount,
  taskUpdatedAt,
  runs,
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
  const ensuredRef = useRef<string | null>(null)

  useEffect(() => {
    if (!taskId || !onEnsureTaskLoaded) return
    const alreadyEnsured = ensuredRef.current === taskId
    if (!alreadyEnsured) {
      ensuredRef.current = taskId
      onEnsureTaskLoaded(taskId)
    }
  }, [taskId, onEnsureTaskLoaded])

  const computedNodeCount = useMemo(() => {
    if (nodeCount) return nodeCount
    if (nodes && nodes.length > 0) return nodes.length
    return undefined
  }, [nodeCount, nodes])

  const lastUpdated = useMemo(() => taskUpdatedAt ?? event.createdAt, [taskUpdatedAt, event.createdAt])
  const validationErrors = validationResult && validationResult.errors.length > 0
  const ctaLabel = runPending ? 'Starting…' : runLabel ?? 'Run'
  const canRun = !!onRunTask && runs.length === 0

  const metaParts: string[] = []
  if (computedNodeCount !== undefined) metaParts.push(`${computedNodeCount} nodes`)
  if (lastUpdated) metaParts.push(`updated ${formatAgo(lastUpdated)}`)

  const meta = (
    <div className={styles.metaRow}>
      <span className={styles.metaLabel}>Task</span>
      <span className={styles.taskName}>{taskTitle || 'Untitled task'}</span>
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
      role='task'
      meta={meta}
      actions={
        <div className={styles.inlineActions}>
          {taskId && (
            <button type='button' className={styles.iconAction} onClick={onOpenTask} aria-label='Open task'>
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
            onClick={onRunTask}
            disabled={runDisabled || runPending}
            title={runDisabled && validationErrors ? 'Fix validation errors to run this task' : undefined}
          >
            {ctaLabel}
          </button>
          {runError && <div className={styles.error}>{runError}</div>}
        </div>
      )}

      {!canRun && runs.length > 0 && <div className={styles.hint}>Run started for this task. See transcript below.</div>}
      {runError && !canRun && <div className={styles.error}>{runError}</div>}

      {validationErrors && validationResult && (
        <div className={styles.validationRow}>
          <TaskRunValidationSummary
            result={validationResult}
            onOpenTask={onOpenTask}
            onFocusNode={onFocusNode}
          />
        </div>
      )}
    </ChatMessage>
  )
}

export default TaskMessageCard
