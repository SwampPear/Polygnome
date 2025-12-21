'use client'
import { useUIStore } from "@/store/ui.store"
import ChatBar from '../ChatBar'
import Menu from '../menu/Menu'
import styles from './page.module.css'

const Page = () => {
  const open = useUIStore(s => s.sidebarOpen)
  
  return (
    <>
      <Menu/>
      <div className={`${styles.wrapper} ${open ? styles.wrapperShifted : ''}`}>
        <div className={styles.chatWrapper}>
          <ChatBar/>
        </div>
      </div>
    </>
    
  )
}

export default Page