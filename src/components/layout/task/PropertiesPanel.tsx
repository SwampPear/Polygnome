'use client'

import { useTaskEditorStore } from '@/store/taskEditor.store'
import styles from './PropertiesPanel.module.css'

const PropertiesPanel = () => {
  const clearSelection = useTaskEditorStore(s => s.clearSelection)
  const selectedNodeId = useTaskEditorStore(s => s.selectedNodeId)

  return (
    <div
      className={`${styles.sideMenu} ${selectedNodeId ? styles.sideMenuOpen : ''}`}
      aria-hidden={!selectedNodeId}
    >
      <div className={styles.sideMenuHeader}>
        <div className={styles.sideMenuTitle}>Node</div>
        <button className={styles.sideMenuClose} onClick={clearSelection}>
          ✕
        </button>
      </div>

      <div className={styles.sideMenuBody}>
        <div className={styles.kv}>
          <div className={styles.k}>Selected</div>
          <div className={styles.v}>{selectedNodeId}</div>
        </div>
      </div>
    </div>
  )
}

export default PropertiesPanel
