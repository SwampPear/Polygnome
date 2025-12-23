'use client'

import { apiFetch } from '@/lib/api'
import { useUIStore } from '@/store/ui.store'
import { useParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import NameInput from '../../menu/NameInput'
import ChatBar from '../ChatBar'
import Menu from '../menu/Menu'
import styles from './page.module.css'

type EventRole = 'user' | 'assistant' | 'system'
type ThreadEvent = {
  id: string
  threadId: string
  seq: number
  type: 'message' | string
  role?: EventRole
  content?: string
  createdAt: string
}

type GetMessagesResponse = {
  threadId: string
  events: ThreadEvent[]
}

const Page = () => {
  const open = useUIStore(s => s.sidebarOpen)
  const params = useParams<{ slug: string }>()
  const threadId = useMemo(() => params?.slug ?? '', [params])

  const [events, setEvents] = useState<ThreadEvent[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')

  useEffect(() => {
    if (!threadId) return

    const load = async () => {
      setStatus('loading')

      try {
        alert(threadId)
        const res: any = await apiFetch<any>(`/thread/${threadId}/events`, { method: 'GET' })

        alert(JSON.stringify(res))
        setEvents(Array.isArray(res.events) ? res.events : [])
        setStatus('idle')
      } catch (err: any){
        alert(err)
        setStatus('error')
      }
    }

    load()
  }, [threadId])

  return (
    <>
      <Menu />
      <NameInput />
      <div className={`${styles.wrapper} ${open ? styles.wrapperShifted : ''}`}>
        <div className={styles.chatWrapper}>
          {status === 'loading' && <div>Loading…</div>}
          {status === 'error' && <div>Failed to load messages.</div>}

          {events
            .filter(e => e.type === 'message' && e.content)
            .sort((a, b) => a.seq - b.seq)
            .map(e => (
              <div key={e.id}>
                <strong>{e.role ?? 'unknown'}:</strong> {e.content}
              </div>
            ))}

          <ChatBar />
        </div>
      </div>
    </>
  )
}

export default Page
