'use client'

import Frosted from '@/components/Frosted'
import { apiFetch } from '@/lib/api'
import { useUIStore } from '@/store/ui.store'
import { useParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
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


const Bubble = ({ e }: { e: ThreadEvent }) => {
  const isUser = e.role === 'user'

  return (
    <div className={isUser ? styles.messageWrapperUser : styles.messageWrapper}>
      {isUser ? (
        <div className={styles.message}>
          <Frosted>
            <div style={{ margin: '6px 8px'}}>
              {e.content}
            </div>
          </Frosted>
        </div>
      ) : (
        <div className={styles.message}>
          {e.content}
        </div>
      )}
    </div>
  )
}

// ---- Streaming payloads (SSE) ----
// Expect server to emit JSON lines like:
// { "type":"assistant_delta", "delta":"hi" }
// { "type":"assistant_done", "event":{...ThreadEvent} }
// Optionally: { "type":"error", "message":"..." }
type StreamMsg =
  | { type: 'assistant_delta'; delta: string }
  | { type: 'assistant_done'; event: ThreadEvent }
  | { type: 'error'; message?: string }

type PendingAssistant = {
  tempId: string
  role: 'assistant'
  content: string
  status: 'streaming' | 'error'
}

const ChatPage = (props: { children: React.ReactNode }) => {
  const open = useUIStore(s => s.sidebarOpen)

  return (
    <>
      <Menu />
      <NameInput />
      <div className={`${styles.container} ${open ? styles.containerOpen : ''}`}>
        <div className={styles.innerContainer}>
          {props.children}
        </div>
      </div>
    </>
  )
}

const Page = () => {
  const params = useParams<{ slug: string }>()
  const threadId = useMemo(() => params?.slug ?? '', [params])

  const [events, setEvents] = useState<ThreadEvent[]>([])
  const [pendingAssistant, setPendingAssistant] = useState<PendingAssistant | null>(null)
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')

  const streamRef = useRef<EventSource | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  const messages = useMemo(() => {
    const persisted = events
      .filter(e => e.type === 'message' && e.content)
      .slice()
      .sort((a, b) => a.seq - b.seq)

    return persisted
  }, [events])

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }

  // Terminates communication with a stream source.
  const closeStream = () => {
    if (streamRef.current) {
      streamRef.current.close()
      streamRef.current = null
    }
  }

  // Load thread events.
  useEffect(() => {
    if (!threadId) return

    const load = async () => {
      setStatus('loading')
      try {
        const res = await apiFetch<GetMessagesResponse>(`/thread/${threadId}/events`, { method: 'GET' })
        setEvents(Array.isArray(res.events) ? res.events : [])
        setPendingAssistant(null)
        setStatus('idle')
      } catch {
        setStatus('error')
      }
    }

    load()
    return () => closeStream()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadId])

  // Start SSE stream (one per thread) for assistant deltas + done
  const startStream = () => {
    if (!threadId) return
    closeStream()

    // If your apiFetch base URL is /api/v1, mirror it here.
    // Using relative path keeps cookies included.
    const es = new EventSource(`/api/v1/thread/${threadId}/stream`)
    streamRef.current = es

    es.onmessage = (ev) => {
      let msg: StreamMsg | null = null
      try {
        msg = JSON.parse(ev.data)
      } catch {
        return
      }
      if (!msg) return

      if (msg.type === 'assistant_delta') {
        setPendingAssistant(prev => {
          const next = prev ?? { tempId: `tmp_${Date.now()}`, role: 'assistant', content: '', status: 'streaming' as const }
          return { ...next, content: next.content + (msg?.delta ?? ''), status: 'streaming' }
        })
        scrollToBottom()
        return
      }

      if (msg.type === 'assistant_done') {
        const finalEvent = msg.event
        setEvents(prev => {
          const exists = prev.some(e => e.id === finalEvent.id)
          if (exists) return prev
          return [...prev, finalEvent]
        })
        setPendingAssistant(null)
        scrollToBottom()
        return
      }

      if (msg.type === 'error') {
        setPendingAssistant(prev => {
          if (!prev) return { tempId: `tmp_${Date.now()}`, role: 'assistant', content: msg?.message ?? 'Something went wrong.', status: 'error' }
          return { ...prev, status: 'error', content: prev.content || (msg?.message ?? 'Something went wrong.') }
        })
      }
    }

    es.onerror = () => {
      // If the connection drops, you can either leave the pending bubble as-is
      // or mark it as error. Here we do a light touch.
      // Browser will auto-retry EventSource; if you don't want that, call closeStream().
    }
  }

  // Ensure stream is running if we have a pending assistant (or after sending)
  useEffect(() => {
    if (!threadId) return
    // Optional: auto-start stream immediately on page load if you want live updates from other tabs.
    startStream()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadId])

  // This is the function you call when the user submits a message from ChatBar.
  // You’ll need to wire ChatBar to accept an `onSend` prop (see note below).
  const sendMessage = async (text: string) => {
    if (!threadId) return
    const content = text.trim()
    if (!content) return

    // Make sure stream is active BEFORE server starts sending deltas
    startStream()

    try {
      // 1) Persist user message
      const created = await apiFetch<ThreadEvent>(`/thread/${threadId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content })
      })

      setEvents(prev => [...prev, created])
      setPendingAssistant({ tempId: `tmp_${Date.now()}`, role: 'assistant', content: '', status: 'streaming' })
      scrollToBottom()

      // 2) Kick off generation (if your server requires an explicit kick)
      // If your POST /messages already triggers generation, delete this call.
      await apiFetch(`/thread/${threadId}/generate`, { method: 'POST' })
    } catch {
      setPendingAssistant({ tempId: `tmp_${Date.now()}`, role: 'assistant', content: 'Failed to send message.', status: 'error' })
    }
  }

  return (
    <ChatPage>
      <div className={styles.gutter}></div>
      <div className={styles.chatWrapper}>
        <div className={styles.fadeTop}/>
        <div className={styles.chatContainer}>
          {status === 'loading' && <div>Loading…</div>}
          {status === 'error' && <div>Failed to load messages.</div>}

          {messages.map(e => (
            <Bubble key={e.id} e={e}/>
          ))}

          {pendingAssistant && (
            <div key={pendingAssistant.tempId} aria-live='polite'>
              <strong>{pendingAssistant.role}:</strong>{' '}
              {pendingAssistant.content || (pendingAssistant.status === 'streaming' ? '…' : '')}
            </div>
          )}

          <div ref={bottomRef} />
        </div>
        <ChatBar onSubmit={sendMessage} />
      </div>
    </ChatPage>
  )
}

export default Page
