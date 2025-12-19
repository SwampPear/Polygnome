'use client'
import { useUIStore } from "@/store/ui.store"
import ChatBar from '../ChatBar'
import styles from './page.module.css'

const Page = () => {
  const open = useUIStore(s => s.sidebarOpen)
  
  return (
    <div className={`${styles.wrapper} ${open ? styles.wrapperShifted : ''}`}>
      <div className={styles.chatWrapper}>
        <div className={styles.newToast}>
          Ask Away
        </div>
        <ChatBar/>
      </div>
    </div>
  )
}

export default Page