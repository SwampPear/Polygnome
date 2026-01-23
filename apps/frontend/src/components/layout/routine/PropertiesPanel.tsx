'use client'

import { useRoutineEditorStore } from '@/store/routineEditor.store'
import { useMemo } from 'react'
import styles from './PropertiesPanel.module.css'

// Sliding panel for adjusting properties of nodes in the routine graph interface.
const PropertiesPanel = () => {
  // node operations
  const editNode = useRoutineEditorStore((s) => s.editNode)
  const clearSelection = useRoutineEditorStore((s) => s.clearSelection)

  // local node state
  const selectedNodeId = useRoutineEditorStore((s) => s.selectedNodeId)
  const node = useRoutineEditorStore((s) =>
    selectedNodeId ? s.nodes.find((n) => n.id === selectedNodeId) : null
  )
  const isOpen = !!selectedNodeId

  // safely returns title
  const title = useMemo(() => {
    if (!node) return ''
    const v = (node as any)?.title
    return typeof v === 'string' ? v : ''
  }, [node])

  // safely returns prompt for prompt nodes TODO: change - bad design
  const prompt = useMemo(() => {
    if (!node) return ''
    const v = (node as any)?.data?.prompt
    return typeof v === 'string' ? v : ''
  }, [node])

  const canEditPrompt = node?.type === 'prompt' // TODO: also change this

  return (
    <div className={isOpen ? styles.wrapperOpen : styles.wrapper} aria-hidden={!isOpen}>
      <div className={styles.header}>
        <div className={styles.title}>Node</div>
        <button className={styles.close} onClick={clearSelection}>
          ✕
        </button>
      </div>

      <div className={styles.body}>
        {!node && (
          <div className={styles.kv}>
            <div className={styles.k}>Selected</div>
            <div className={styles.v}>{selectedNodeId}</div>
          </div>
        )}

        {node && (
          <>
            <div className={styles.kv}>
              <div className={styles.k}>Selected</div>
              <div className={styles.v}>{node.id}</div>
            </div>

            <div className={styles.kv}>
              <div className={styles.k}>Type</div>
              <div className={styles.v}>{node.type}</div>
            </div>

            <div className={styles.section}>
              <div className={styles.sectionTitle}>Title</div>

              <input
                className={styles.input}
                value={title}
                onChange={(e) => editNode(node.id, { title: e.target.value })}
                placeholder='Untitled'
                spellCheck={false}
              />
            </div>

            {/* TODO: Change this - bad design again but will work with just primary nodes for now */}
            {canEditPrompt && (
              <div className={styles.section}>
                <div className={styles.sectionTitle}>Prompt</div>

                <textarea
                  className={styles.textarea}
                  value={prompt}
                  onChange={(e) =>
                    editNode(node.id, {
                      data: { prompt: e.target.value }
                    })
                  }
                  placeholder='Write a prompt...'
                  rows={10}
                  spellCheck={false}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default PropertiesPanel
