'use client'
import { ThreadNameInput } from '@/components/layout/menu/save/NameInput'
import SaveMenu from '@/components/layout/menu/save/SaveMenu'
import ChatInterface from '@/components/thread/ChatInterface'
import { useUIStore } from '@/store/ui.store'
import styles from './page.module.css'

const Page = () => {
  const open = useUIStore(s => s.sidebarOpen)

  return (
    <div style={{ position: 'relative' }}>
      <SaveMenu>
        <ThreadNameInput/>
      </SaveMenu>
      <div className={`${styles.container} ${open ? styles.containerOpen : ''}`}>
        <div className={styles.innerContainer}>
          <ChatInterface />
        </div>
      </div>
    </div>
  )
}

export default Page
