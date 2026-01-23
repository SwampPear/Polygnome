'use client'

import styles from './RoutineRunTraceList.module.css'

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

type RoutineRunTraceListProps = {
  nodes: TraceNode[]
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

// Render run execution as a flat log-style list (one row per node) to avoid nested bubbles.
const RoutineRunTraceList = ({ nodes }: RoutineRunTraceListProps) => {
  return (
    <div className={styles.list}>
      {nodes.map(node => {
        const label = node.index.toString().padStart(2, '0')
        const text = (() => {
          if (node.errorText) return node.errorText
          if (node.output !== undefined && node.output !== null) {
            const raw = typeof node.output === 'string' ? node.output : JSON.stringify(node.output)
            return raw.length > 220 ? `${raw.slice(0, 220)}…` : raw
          }
          return `${node.title || node.id} (${statusLabel(node.status)})`
        })()

        return (
          <div key={node.id} className={`${styles.line} ${styles[`state_${node.status}`]}`}>
            <div className={styles.lineLabel}>{label}</div>
            <div className={styles.lineBody}>
              <div className={styles.lineTitle}>{node.title || node.id}</div>
              <div className={styles.lineText}>{text}</div>
            </div>
            <div className={styles.lineMeta}>
              <div className={styles.statePill}>{statusLabel(node.status)}</div>
              <div className={styles.duration}>{node.durationLabel}</div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default RoutineRunTraceList
