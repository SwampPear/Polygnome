'use client'

import { XIcon } from '@/components/icon/Icon'
import Frosted from '@/components/ui/frosted/Frosted'
import { PendingAssistant, ThreadEvent } from '@/lib/chat/types'
import styles from './ChatBubble.module.css'

type TaskNodeSummary = { id: string; type?: string; title?: string }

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

export const TaskSelectionBubble = (props: { taskTitle: string; nodes?: TaskNodeSummary[] }) => {
  const lines =
    props.nodes && props.nodes.length > 0
      ? props.nodes.map(n => {
          const label = n.title?.trim() || n.id
          return `${n.type ?? 'node'} • ${label}`
        })
      : [
          'Queued: validate inputs',
          'Running: generate spec from prompt',
          'Completed: scaffold PR branch',
          'Pending: request code review'
        ]

  return (
    <div className={`${styles.wrapper} ${styles.taskSearchWrapper}`}>
      <div className={`${styles.content} ${styles.taskSelection}`}>
        <div className={styles.taskSearchHeader}>
          <span className={styles.taskSearchTitle}>{props.taskTitle || 'Untitled task'}</span>
        </div>
        <div className={styles.taskSelectionRow}>
          <div className={styles.taskSearchRowTitle}>{props.taskTitle || 'Untitled task'}</div>
        </div>
        <div className={styles.taskLogList}>
          {lines.map((line, idx) => (
            <div key={idx} className={styles.taskLogLine}>
              {line}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
