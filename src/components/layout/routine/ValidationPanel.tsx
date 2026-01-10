'use client'

import Frosted from '@/components/ui/frosted/Frosted'
import type { RoutineValidationResult } from '@/lib/routine/validate'
import { useRoutineEditorStore } from '@/store/routineEditor.store'
import styles from './ValidationPanel.module.css'

const ValidationPanel = () => {
  const validation = useRoutineEditorStore((s) => s.validation)
  const addNode = useRoutineEditorStore((s) => s.addNode)
  const selectNode = useRoutineEditorStore((s) => s.selectNode)

  const missingInput = validation.errors.some((e) => e.id === 'missing_input')
  const missingOutput = validation.errors.some((e) => e.id === 'missing_output')
  const hasErrors = validation.errors.length > 0
  const hasWarnings = validation.warnings.length > 0

  const renderList = (items: RoutineValidationResult['errors'], variant: 'error' | 'warning') => {
    if (!items.length) return null
    return (
      <ul className={styles.list}>
        {items.map((item, idx) => {
          const key = `${variant}-${item.id}-${item.nodeId ?? item.edgeId ?? idx}`
          const ctaLabel = item.id === 'missing_input' ? '+ Add input' : '+ Add output'
          const textClass = variant === 'error' ? styles.errorText : styles.warningText
          const clickable = !!item.nodeId
          const onFocus = clickable ? () => selectNode(item.nodeId!) : undefined
          const isAddInput = item.id === 'missing_input'
          const isAddOutput = item.id === 'missing_output'

          return (
            <li
              key={key}
              className={variant === 'error' ? styles.errorRow : styles.warningRow}
            >
              <button
                type='button'
                className={clickable ? styles.messageButton : styles.messageStatic}
                onClick={onFocus}
                disabled={!clickable}
                title={clickable ? 'Select node' : undefined}
              >
                <span className={textClass}>{item.message}</span>
              </button>

              {(isAddInput || isAddOutput) && (
                <button
                  type='button'
                  className={styles.cta}
                  onClick={isAddInput ? () => addNode({ type: 'input' }) : () => addNode({ type: 'output' })}
                  aria-label={ctaLabel}
                >
                  {ctaLabel}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    )
  }

  const helperParts = []
  if (missingInput) helperParts.push('Start with an input node.')
  if (missingOutput) helperParts.push('Finish with an output node.')

  const statusLabel = hasErrors ? 'Needs setup' : hasWarnings ? 'Warnings' : 'Valid'
  const statusClass = hasErrors ? styles.invalid : hasWarnings ? styles.warning : styles.valid

  return (
    <div className={styles.wrapper} aria-live='polite'>
      <Frosted className={styles.card}>
        <div className={styles.header}>
          <div className={styles.title}>Validation</div>
          <div className={statusClass}>
            {statusLabel}
          </div>
        </div>

        {!hasErrors && !hasWarnings && <div className={styles.hint}>Routine is ready to run.</div>}

        {hasErrors && (
          <>
            {renderList(validation.errors, 'error')}
            <div className={styles.helper}>
              <span>Fix validation errors to run this routine.</span>
              {helperParts.map((text, i) => (
                <span key={`${text}-${i}`} className={styles.helperDetail}>
                  {text}
                </span>
              ))}
            </div>
          </>
        )}

        {!hasErrors && hasWarnings && (
          <>
            <div className={styles.hint}>Warnings will not block running this routine.</div>
            {renderList(validation.warnings, 'warning')}
          </>
        )}
      </Frosted>
    </div>
  )
}

export default ValidationPanel
