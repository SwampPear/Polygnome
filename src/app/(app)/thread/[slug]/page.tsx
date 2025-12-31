'use client'

import { useAuth } from '@/components/auth/AuthProvider'
import AuthMenu from '@/components/layout/menu/auth/AuthMenu'
import { ThreadNameInput } from '@/components/layout/menu/save/NameInput'
import SaveMenu from '@/components/layout/menu/save/SaveMenu'
import ChatInterface from '@/components/thread/ChatInterface'
import { useUIStore } from '@/store/ui.store'
import { notFound } from 'next/navigation'
import { useEffect } from 'react'
import styles from './page.module.css'

const Page = () => {
  const open = useUIStore(s => s.sidebarOpen)
  const { status } = useAuth()

  useEffect(() => {
    if (status === 'guest') notFound()
  }, [status])

  // avoid flashing the page while auth is being resolved
  if (status !== 'authed') return null

  return (
    <div style={{ position: 'relative' }}>
      <SaveMenu>
        <ThreadNameInput/>
      </SaveMenu>
      <AuthMenu absolute />
      <div className={`${styles.container} ${open ? styles.containerOpen : ''}`}>
        <div className={styles.innerContainer}>
          <ChatInterface />
        </div>
      </div>
    </div>
  )
}

export default Page
