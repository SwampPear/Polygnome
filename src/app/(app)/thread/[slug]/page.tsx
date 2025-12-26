'use client'

import ChatInterface from '@/components/chat/ChatInterface'
import AuthMenu from '@/components/layout/menu/auth/AuthMenu'
import SaveMenu from '@/components/layout/menu/top/SaveMenu'
import { useUIStore } from '@/store/ui.store'
import styles from './page.module.css'

const Page = () => {
  const open = useUIStore(s => s.sidebarOpen)

  return (
    <div style={{position: 'relative'}}>
      <SaveMenu/>
      <AuthMenu absolute/>
      <div className={`${styles.container} ${open ? styles.containerOpen : ''}`}>
        <div className={styles.innerContainer}>
          <ChatInterface/>
        </div>
      </div>
    </div>
  )
}

export default Page