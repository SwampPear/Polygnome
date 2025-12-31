'use client'

import TaskRunNodeDetails from './TaskRunNodeDetails'
import styles from './TaskRunTraceList.module.css'

export type TraceNode = {
  id: string
  title: string
  type?: string
  status: 'queued' | 'running' | 'paused' | 'failed' | 'succeeded' | 'canceled' | 'skipped'
  index: number
  durationLabel: string
  startedAt?: string
  finishedAt?: string
  output?: any
  input?: any
  logs?: string[]
  errorText?: string
}

type TaskRunTraceListProps = {
  nodes: TraceNode[]
  expandedId: string | null
  onToggle: (nodeId: string) => void
  forceShowInputs?: boolean
  onCopyError?: (text: string) => void
}

const statusLabel = (status: TraceNode['status']) => {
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
    case 'skipped':
      return 'Skipped'
    default:
      return 'Queued'
  }
}

const TaskRunTraceList = ({ nodes, expandedId, onToggle, forceShowInputs, onCopyError }: TaskRunTraceListProps) => {
  return (
    <div className={styles.list}>
      {nodes.map(node => {
        const open = expandedId === node.id
        return (
          <div key={node.id} className={`${styles.row} ${styles[`status_${node.status}`]}`}>
            <button className={styles.rowMain} type='button' onClick={() => onToggle(node.id)}>
              <div className={styles.nodeIndex}>{node.index}</div>
              <div className={styles.nodeMeta}>
                <div className={styles.nodeTitle}>{node.title || node.id}</div>
                <div className={styles.nodeType}>{node.type || 'node'}</div>
              </div>
              <div className={styles.metaRight}>
                <div className={styles.statusPill}>
                  <span className={styles.statusDot} />
                  {statusLabel(node.status)}
                </div>
                <div className={styles.duration}>{node.durationLabel}</div>
                <div className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`} aria-hidden />
              </div>
            </button>
            {open && (
              <TaskRunNodeDetails
                node={node}
                forceShowInputs={forceShowInputs}
                onCopyError={onCopyError}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

export default TaskRunTraceList
