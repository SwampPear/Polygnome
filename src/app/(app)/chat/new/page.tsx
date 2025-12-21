'use client'

import { useUIStore } from '@/store/ui.store'
import { useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import ChatBar from '../ChatBar'
import Menu from '../menu/Menu'
import styles from './page.module.css'

const Page = () => {
  const open = useUIStore(s => s.sidebarOpen)
  const router = useRouter()
  const [isCreating, setIsCreating] = useState(false)

  const createThread = useCallback(
    async (initialMessage: string) => {
      if (isCreating) return
      setIsCreating(true)

      try {
        const res = await fetch('/api/chat/threads', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ initialMessage })
        })

        if (!res.ok) {
          const text = await res.text().catch(() => '')
          throw new Error(text || `Failed to create thread (${res.status})`)
        }

        const data: { slug: string } = await res.json()
        router.push(`/chat/${data.slug}`)
      } finally {
        setIsCreating(false)
      }
    },
    [router, isCreating]
  )

  return (
    <>
      <Menu/>
      <div className={`${styles.wrapper} ${open ? styles.wrapperShifted : ''}`}>
        <div className={styles.chatWrapper}>
          <div className={styles.newToast}>Ask Away</div>

          <ChatBar
            disabled={isCreating}
            onSubmit={createThread}
          />
        </div>
      </div>
    </>
    
  )
}

export default Page
