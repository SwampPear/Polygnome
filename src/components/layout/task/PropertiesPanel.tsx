'use client'

import { useTaskEditorStore } from "@/store/taskEditor.store"
import { useMemo } from "react"
import styles from "./PropertiesPanel.module.css"

const PropertiesPanel = () => {
  const clearSelection = useTaskEditorStore((s) => s.clearSelection)
  const selectedNodeId = useTaskEditorStore((s) => s.selectedNodeId)
  const editNode = useTaskEditorStore((s) => s.editNode)

  const node = useTaskEditorStore((s) =>
    selectedNodeId ? s.nodes.find((n) => n.id === selectedNodeId) : null
  )

  const isOpen = !!selectedNodeId
  const isInput = node?.type === "input"

  const title = useMemo(() => {
    if (!node) return ""
    const v = (node as any)?.title
    return typeof v === "string" ? v : ""
  }, [node])

  const prompt = useMemo(() => {
    if (!node) return ""
    const v = (node.data as any)?.prompt
    return typeof v === "string" ? v : ""
  }, [node])

  return (
    <div
      className={`${styles.sideMenu} ${isOpen ? styles.sideMenuOpen : ""}`}
      aria-hidden={!isOpen}
    >
      <div className={styles.sideMenuHeader}>
        <div className={styles.sideMenuTitle}>Node</div>
        <button className={styles.sideMenuClose} onClick={clearSelection}>
          ✕
        </button>
      </div>

      <div className={styles.sideMenuBody}>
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
                placeholder="Untitled"
                spellCheck={false}
              />
            </div>

            {isInput && (
              <div className={styles.section}>
                <div className={styles.sectionTitle}>Prompt</div>

                <textarea
                  className={styles.textarea}
                  value={prompt}
                  onChange={(e) =>
                    editNode(node.id, (prev) => ({
                      ...prev,
                      data: {
                        ...(prev.data ?? {}),
                        prompt: e.target.value
                      }
                    }))
                  }
                  placeholder="Write a prompt..."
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
