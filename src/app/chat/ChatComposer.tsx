'use client'

import { useUIStore } from '@/store/ui.store'
import ChatBar from './ChatBar'
import styles from './ChatComposer.module.css'

const ChatComposer = () => {
  const open = useUIStore(s => s.sidebarOpen)
  
  return (
    <div className={`${styles.wrapper} ${open ? styles.wrapperShifted : ''}`}>
      <div className={styles.chatWrapper}>
        <ChatBar/>
      </div>
    </div>
  )
}

export default ChatComposer