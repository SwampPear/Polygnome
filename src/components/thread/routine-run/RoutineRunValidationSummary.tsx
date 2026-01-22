'use client'

import { DownChevronIcon } from '@/components/icon/Icon'
import { RoutineValidationResult } from '@/lib/routine/validate'
import { useState } from 'react'
import styles from './RoutineRunValidationSummary.module.css'

type Props = {
  result: RoutineValidationResult
  onOpenRoutine?: () => void
  onFocusNode?: (nodeId: string) => void
}

const RoutineRunValidationSummary = ({ result, onOpenRoutine, onFocusNode }: Props) => {
  const [open, setOpen] = useState(false)
  if (!result || result.errors.length === 0) return null

  const count = result.errors.length

  return (
    <div className={styles.wrapper}>
      <button className={styles.summary} type='button' onClick={() => setOpen((v) => !v)}>
        <span className={styles.dot} aria-hidden />
        <span className={styles.summaryText}>Can’t run: {count} validation {count === 1 ? 'error' : 'errors'}</span>
        <DownChevronIcon className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`} />
      </button>

      {open && (
        <div className={styles.list}>
          {result.errors.map((err, idx) => {
            const key = `${err.id}-${err.nodeId ?? err.edgeId ?? idx}`
            const hasNode = !!err.nodeId && !!onFocusNode
            return (
              <div key={key} className={styles.row}>
                <div className={styles.message}>{err.message}</div>
                {hasNode && (
                  <button
                    type='button'
                    className={styles.viewButton}
                    onClick={() => onFocusNode?.(err.nodeId!)}
                  >
                    View node
                  </button>
                )}
              </div>
            )
          })}
          <div className={styles.actions}>
            <button type='button' className={styles.openRoutine} onClick={onOpenRoutine}>
              Open routine to fix
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default RoutineRunValidationSummary
