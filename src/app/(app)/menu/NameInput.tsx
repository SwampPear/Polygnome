'use client'

import { useUIStore } from '@/store/ui.store'
import styles from './NameInput.module.css'

const NameInput = () => {
  const open = useUIStore(s => s.sidebarOpen)

  return (
    <input className={`${styles.input} ${open ? styles.inputShifted : ''}`} defaultValue="Untitled"/>
  )
}

export default NameInput