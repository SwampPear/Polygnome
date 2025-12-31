'use client'

import { XIcon } from '@/components/icon/Icon'
import Frosted from '@/components/ui/frosted/Frosted'
import { PendingAssistant, ThreadEvent } from '@/lib/chat/types'
import { useEffect, useRef } from 'react'
import styles from './ChatBubble.module.css'

type TaskNodeSummary = { id: string; type?: string; title?: string }
type ExecutingNodeMap = Record<string, boolean>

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
  nodes?: TaskNodeSummary[]
  status?: 'idle' | 'loading' | 'error'
  executingNodeIds?: ExecutingNodeMap
  onEnsureTaskLoaded?: (taskId: string) => void
  onRunTask?: () => void
  runLabel?: string
  runDisabled?: boolean
  runPending?: boolean
  runError?: string | null
}

type TaskNodeRow =
  | { kind: 'message'; id: string; label: string }
  | { kind: 'node'; id: string; index: number; type: string; title: string; executing: boolean }

export const Bubble = ({ e }: { e: ThreadEvent }) => {
  const isUser = e.role === 'user'

  return (
    <div className={isUser ? styles.wrapperUser : styles.wrapper}>
      {isUser ? (
        <div className={styles.content}>
          <Frosted>
            <div className={styles.innerContent}>
              {e.content}
            </div>
          </Frosted>
        </div>
      ) : (
        <div className={styles.content}>
          {e.content}
        </div>
      )}
    </div>
  )
}

export const PendingBubble = ({ p }: { p: PendingAssistant }) => {
  return (
    <div className={styles.wrapper}>
      <div className={styles.content}>
        {p.content || (p.status === 'streaming' ? '…' : '')}
      </div>
    </div>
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
  nodes,
  status = 'idle',
  executingNodeIds,
  onEnsureTaskLoaded,
  onRunTask,
  runLabel,
  runDisabled,
  runPending,
  runError
}: TaskSelectionBubbleProps) => {
  // ensure details are fetched even if the caller hasn't yet (fire once per taskId)
  const ensuredRef = useRef<string | null>(null)
  useEffect(() => {
    if (!taskId || !onEnsureTaskLoaded) return
    const alreadyEnsured = ensuredRef.current === taskId
    const needsLoad = !nodes || status === 'loading'
    if (!alreadyEnsured && needsLoad) {
      ensuredRef.current = taskId
      onEnsureTaskLoaded(taskId)
    }
  }, [taskId, nodes, status, onEnsureTaskLoaded])

  const rows: TaskNodeRow[] = (() => {
    if (status === 'loading') return [{ kind: 'message', id: 'loading', label: 'Loading task nodes…' }]
    if (status === 'error') return [{ kind: 'message', id: 'error', label: 'Failed to load task nodes.' }]
    if (nodes && nodes.length > 0) {
      return nodes.map((n, idx) => ({
        kind: 'node' as const,
        id: n.id || String(idx),
        index: idx + 1,
        type: n.type || 'node',
        title: n.title?.trim() || n.id || 'Untitled node',
        executing: !!(n.id && executingNodeIds?.[n.id])
      }))
    }
    return [{ kind: 'message', id: 'empty', label: 'No task nodes yet.' }]
  })()

  const hasMessageRows = rows[0]?.kind === 'message'
  const showRun = !!onRunTask
  const buttonLabel = runPending ? 'Starting…' : runLabel ?? 'Run task'

  return (
    <div className={`${styles.wrapper} ${styles.taskSearchWrapper}`}>
      <div className={`${styles.content} ${styles.taskSelection}`}>
        <div className={styles.taskSearchHeader}>
          <span className={styles.taskSearchTitle}>{taskTitle || 'Untitled task'}</span>
        </div>
        {hasMessageRows ? (
          <div className={styles.taskLogList}>
            {rows.map(row => (
              <div key={row.id} className={styles.taskLogLine}>
                {'label' in row ? row.label : ''}
              </div>
            ))}
          </div>
        ) : (
          <div className={styles.taskNodeList}>
            {rows.map(row => {
              if (row.kind !== 'node') return null
              return (
                <div key={row.id} className={styles.taskNodeRow}>
                  <div className={styles.taskNodeIndex}>{row.index}</div>
                  <div className={styles.taskNodeMeta}>
                    <div className={styles.taskNodeTitle}>{row.title}</div>
                    <div className={styles.taskNodeType}>{row.type}</div>
                  </div>
                  {row.executing && <div className={styles.taskNodeStatus}>Executing</div>}
                </div>
              )
            })}
          </div>
        )}
        {showRun && (
          <div className={styles.runRow}>
            <button
              type='button'
              className={styles.runButton}
              onClick={onRunTask}
              disabled={runDisabled || runPending}
            >
              {buttonLabel}
            </button>
            {runError && <div className={styles.runError}>{runError}</div>}
          </div>
        )}
      </div>
    </div>
  )
}
