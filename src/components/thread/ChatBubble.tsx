'use client'

import { CopyIcon, XIcon } from '@/components/icon/Icon'
import { PendingAssistant, ThreadEvent } from '@/lib/chat/types'
import { TaskValidationResult } from '@/lib/task/validate'
import { useCallback, useEffect, useRef, useState } from 'react'
import ChatMessage from './ChatMessage'
import styles from './ChatBubble.module.css'
import TaskRunValidationSummary from './task-run/TaskRunValidationSummary'

type TaskOption = {
  id: string
  title: string
}

type TaskSearchBubbleProps = {
  query: string
  tasks: TaskOption[]
  loading: boolean
  error: boolean
  onQueryChange: (value: string) => void
  onSelect: (task: TaskOption) => void
  onClose?: () => void
}

type TaskSelectionBubbleProps = {
  taskId?: string
  taskTitle: string
  onEnsureTaskLoaded?: (taskId: string) => void
  onRunTask?: () => void
  runLabel?: string
  runDisabled?: boolean
  runPending?: boolean
  runError?: string | null
  validationResult?: TaskValidationResult | null
  onOpenTask?: () => void
  onFocusNode?: (nodeId: string) => void
}

export const Bubble = ({ e }: { e: ThreadEvent }) => {
  const role = (e.role ?? 'assistant') as 'user' | 'assistant' | 'system' | 'task'
  const isAssistant = role === 'assistant'
  const [copyVisible, setCopyVisible] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!isAssistant) return
    setCopyVisible(false)
    const timer = window.setTimeout(() => setCopyVisible(true), 180)
    return () => window.clearTimeout(timer)
  }, [isAssistant, e.id])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1200)
    return () => window.clearTimeout(timer)
  }, [copied])

  const handleCopy = useCallback(async () => {
    if (!isAssistant) return
    if (!e.content) return
    try {
      await navigator?.clipboard?.writeText(e.content)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }, [isAssistant, e.content])

  return (
    <div className={isAssistant ? styles.copyWrapper : undefined}>
      <ChatMessage
        role={role}
        content={e.content ?? ''}
        muted={role === 'system'}
      />
      {isAssistant && !!e.content && (
        <button
          type='button'
          className={[
            styles.copyButton,
            copyVisible ? styles.copyButtonVisible : '',
            copied ? styles.copyButtonCopied : ''
          ]
            .filter(Boolean)
            .join(' ')}
          onClick={handleCopy}
          aria-label='Copy message'
        >
          <CopyIcon className={styles.copyIcon} />
        </button>
      )}
    </div>
  )
}

export const PendingBubble = ({ p }: { p: PendingAssistant }) => {
  return (
    <ChatMessage
      role='assistant'
      content={p.content || (p.status === 'streaming' ? '…' : '')}
      muted
    />
  )
}

export const TaskSearchBubble = (props: TaskSearchBubbleProps) => {
  return (
    <div className={`${styles.wrapper} ${styles.taskSearchWrapper}`}>
      <div className={`${styles.content} ${styles.taskSearch}`}>
        <div className={styles.taskSearchHeader}>
          <span className={styles.taskSearchTitle}>Search tasks</span>
          {props.onClose && (
            <button className={styles.taskSearchClose} type="button" onClick={props.onClose} aria-label="Close">
              <XIcon className={styles.taskSearchCloseIcon} />
            </button>
          )}
        </div>
        <input
          className={styles.taskSearchInput}
          placeholder="Find a task…"
          type="search"
          value={props.query}
          onChange={e => props.onQueryChange(e.target.value)}
        />
        <div className={styles.taskSearchHint}>Link an existing task to this thread.</div>

        <div className={styles.taskSearchList}>
          {props.loading && <div className={styles.taskSearchHint}>Loading tasks…</div>}
          {props.error && <div className={styles.taskSearchError}>Failed to load tasks.</div>}
          {!props.loading && !props.error && props.tasks.length === 0 && (
            <div className={styles.taskSearchHint}>No tasks yet.</div>
          )}
          {!props.loading &&
            !props.error &&
            props.tasks.map(t => (
              <button
                key={t.id}
                className={styles.taskSearchRow}
                type="button"
                onClick={() => props.onSelect(t)}
              >
                <div className={styles.taskSearchRowTitle}>{t.title?.trim() || 'Untitled task'}</div>
                <div className={styles.taskSearchSelect}>Select</div>
              </button>
            ))}
        </div>
      </div>
    </div>
  )
}

export const TaskSelectionBubble = ({
  taskId,
  taskTitle,
  onEnsureTaskLoaded,
  onRunTask,
  runLabel,
  runDisabled,
  runPending,
  runError,
  validationResult,
  onOpenTask,
  onFocusNode
}: TaskSelectionBubbleProps) => {
  const ensuredRef = useRef<string | null>(null)
  useEffect(() => {
    if (!taskId || !onEnsureTaskLoaded) return
    const alreadyEnsured = ensuredRef.current === taskId
    if (!alreadyEnsured) {
      ensuredRef.current = taskId
      onEnsureTaskLoaded(taskId)
    }
  }, [taskId, onEnsureTaskLoaded])

  const showRun = !!onRunTask
  const buttonLabel = runPending ? 'Starting…' : runLabel ?? 'Run task'

  return (
    <div className={`${styles.wrapper} ${styles.taskSearchWrapper}`}>
      <div className={`${styles.content} ${styles.taskSelection}`}>
        <div className={styles.taskSearchHeader}>
          <span className={styles.taskSearchTitle}>{taskTitle || 'Untitled task'}</span>
        </div>
        {showRun && (
          <div className={styles.runRow}>
            <button
              type='button'
              className={styles.runButton}
              onClick={onRunTask}
              disabled={runDisabled || runPending}
              title={runDisabled ? (runError || 'Fix validation errors to run this task') : undefined}
            >
              {buttonLabel}
            </button>
            {runError && <div className={styles.runError}>{runError}</div>}
            {validationResult && validationResult.errors.length > 0 && (
              <TaskRunValidationSummary
                result={validationResult}
                onOpenTask={onOpenTask}
                onFocusNode={onFocusNode}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
