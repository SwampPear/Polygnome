'use client'

import Frosted from '@/components/ui/frosted/Frosted'
import type { TaskValidationResult } from '@/lib/task/validate'
import { useTaskEditorStore } from '@/store/taskEditor.store'
import styles from './ValidationPanel.module.css'

const ValidationPanel = () => {
  const validation = useTaskEditorStore((s) => s.validation)
  const addNode = useTaskEditorStore((s) => s.addNode)

  const missingInput = validation.errors.some((e) => e.id === 'missing_input')
  const missingOutput = validation.errors.some((e) => e.id === 'missing_output')

  const renderErrors = (result: TaskValidationResult) => {
    if (result.isValid) return null
    return (
      <ul className={styles.list}>
        {result.errors.map((err) => {
          const ctaLabel = err.id === 'missing_input' ? '+ Add input' : '+ Add output'
          const onClick =
            err.id === 'missing_input'
              ? () => addNode({ type: 'input' })
              : () => addNode({ type: 'output' })

          return (
            <li key={err.id} className={styles.errorRow}>
              <span className={styles.errorText}>{err.message}</span>
              <button
                type='button'
                className={styles.cta}
                onClick={onClick}
                aria-label={ctaLabel}
              >
                {ctaLabel}
              </button>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div className={styles.wrapper} aria-live='polite'>
      <Frosted className={styles.card}>
        <div className={styles.header}>
          <div className={styles.title}>Validation</div>
          <div className={validation.isValid ? styles.valid : styles.invalid}>
            {validation.isValid ? 'Valid' : 'Needs setup'}
          </div>
        </div>

        {validation.isValid ? (
          <div className={styles.hint}>Task is ready to run.</div>
        ) : (
          <>
            {renderErrors(validation)}
            <div className={styles.helper}>
              {missingInput && <span>Start with an input node.</span>}
              {missingInput && missingOutput && <span className={styles.bullet}>•</span>}
              {missingOutput && <span>Finish with an output node.</span>}
            </div>
          </>
        )}
      </Frosted>
    </div>
  )
}

export default ValidationPanel
