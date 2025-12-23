'use client'
import { useUIStore } from "@/store/ui.store"
import NameInput from '../../menu/NameInput'
import ChatBar from '../ChatBar'
import Menu from '../menu/Menu'
import styles from './page.module.css'

const Page = () => {
  const open = useUIStore(s => s.sidebarOpen)
  
  return (
    <>
      <Menu/>
      <NameInput/>
      <div className={`${styles.wrapper} ${open ? styles.wrapperShifted : ''}`}>
        <div className={styles.chatWrapper}>
          <ChatBar/>
        </div>
      </div>
    </>
    
  )
}

export default Page