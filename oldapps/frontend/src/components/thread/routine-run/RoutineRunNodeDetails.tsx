'use client'

import { useEffect, useMemo, useState } from 'react'
import type { TraceNode } from './RoutineRunTraceList'
import styles from './RoutineRunNodeDetails.module.css'

type RoutineRunNodeDetailsProps = {
  node: TraceNode
  forceShowInputs?: boolean
  onCopyError?: (text: string) => void
}

const stringify = (value: any) => {
  if (value == null) return ''
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

const FileList = ({ files }: { files: string[] }) => {
  return (
    <div className={styles.fileRow}>
      {files.map(f => (
        <span key={f} className={styles.fileChip}>{f}</span>
      ))}
    </div>
  )
}

const RoutineRunNodeDetails = ({ node, forceShowInputs, onCopyError }: RoutineRunNodeDetailsProps) => {
  const [showInputs, setShowInputs] = useState(false)
  const [showLogs, setShowLogs] = useState(false)

  useEffect(() => {
    if (forceShowInputs) {
      setShowInputs(true)
    }
  }, [forceShowInputs])

  const outputText = useMemo(() => stringify(node.output), [node.output])
  const inputText = useMemo(() => stringify(node.input), [node.input])
  const logs = useMemo(() => (Array.isArray(node.logs) ? node.logs : []), [node.logs])

  const fileList = useMemo(() => {
    if (!node.output) return []
    if (Array.isArray((node.output as any).files)) return (node.output as any).files as string[]
    if (Array.isArray(node.output) && node.output.every(it => typeof it === 'string')) return node.output as string[]
    return []
  }, [node.output])

  return (
    <div className={styles.details}>
      <div className={styles.detailBlock}>
        <div className={styles.detailHeader}>
          <span>Inputs</span>
          <button type='button' className={styles.toggle} onClick={() => setShowInputs(v => !v)}>
            {showInputs ? 'Hide' : 'View'}
          </button>
        </div>
        {showInputs && (inputText ? <pre className={styles.pre}>{inputText}</pre> : <div className={styles.placeholder}>No inputs captured.</div>)}
      </div>

      <div className={styles.detailBlock}>
        <div className={styles.detailHeader}>
          <span>Output</span>
        </div>
        {fileList.length > 0 && <FileList files={fileList} />}
        {outputText ? <pre className={styles.pre}>{outputText}</pre> : <div className={styles.placeholder}>No output yet.</div>}
      </div>

      {logs.length > 0 && (
        <div className={styles.detailBlock}>
          <div className={styles.detailHeader}>
            <span>Logs</span>
            <button type='button' className={styles.toggle} onClick={() => setShowLogs(v => !v)}>
              {showLogs ? 'Hide' : 'Show'}
            </button>
          </div>
          {showLogs && (
            <div className={styles.logArea}>
              {logs.map((l, idx) => (
                <div key={`${idx}_${l}`} className={styles.logLine}>{l}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {node.errorText && (
        <div className={`${styles.detailBlock} ${styles.errorBlock}`}>
          <div className={styles.detailHeader}>
            <span>Error</span>
            <button
              type='button'
              className={styles.toggle}
              onClick={() => onCopyError?.(node.errorText ?? '')}
            >
              Copy error
            </button>
          </div>
          <pre className={styles.pre}>{node.errorText}</pre>
        </div>
      )}
    </div>
  )
}

export default RoutineRunNodeDetails
