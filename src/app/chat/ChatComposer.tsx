'use client'

import { useUIStore } from '@/store/ui.store'
import styles from './ChatComposer.module.css'

const ChatComposer = () => {
  const open = useUIStore(s => s.sidebarOpen)
  
  return (
    <div className={`${styles.wrapper} ${open ? styles.wrapperShifted : ''}`}>
    </div>
  )
}

export default ChatComposer