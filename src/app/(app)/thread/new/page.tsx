'use client'

import AuthMenu from '@/components/layout/menu/auth/AuthMenu'
import { apiFetch } from '@/lib/api/api'
import { useUIStore } from '@/store/ui.store'
import { useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import ChatBar from '../../../../components/chat/ChatBar'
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
        const res: any = await apiFetch<any>('/thread', { 
          method: 'POST',
          body: JSON.stringify({ message: initialMessage })
        })

        router.push(`/thread/${res.thread.id}`)
      } catch (err: any) {
        alert(err)
      } finally {
        setIsCreating(false)
      }
    },
    [router, isCreating]
  )

  return (
    <>
      <AuthMenu absolute/>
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
