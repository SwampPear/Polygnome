'use client'

import AuthMenu from '@/components/layout/menu/AuthMenu'
import Frosted from '@/components/ui/Frosted'
import { apiFetch } from '@/lib/api/api'
import { useUIStore } from '@/store/ui.store'
import { useParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import ChatBar from '../../../../components/chat/ChatBar'
import NameInput from '../../menu/NameInput'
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

type GetEventsResponse = {
  threadId: string
  events: ThreadEvent[]
}

type PendingAssistant = {
  tempId: string
  role: 'assistant'
  content: string
  status: 'streaming' | 'error'
}

type NDJSONChunk =
  | { type: 'delta'; delta: string; modelId?: string }
  | { type: 'done'; modelId?: string }
  | { type: 'error'; error?: string; modelId?: string }

const Bubble = ({ e }: { e: ThreadEvent }) => {
  const isUser = e.role === 'user'

  return (
    <div className={isUser ? styles.messageWrapperUser : styles.messageWrapper}>
      {isUser ? (
        <div className={styles.message}>
          <Frosted>
            <div style={{ margin: '6px 8px' }}>{e.content}</div>
          </Frosted>
        </div>
      ) : (
        <div className={styles.message}>{e.content}</div>
      )}
    </div>
  )
}

const PendingBubble = ({ p }: { p: PendingAssistant }) => {
  return (
    <div className={styles.messageWrapper}>
      <div className={styles.message}>
        {p.content || (p.status === 'streaming' ? '…' : '')}
      </div>
    </div>
  )
}

const ChatPage = (props: { children: React.ReactNode }) => {
  const open = useUIStore(s => s.sidebarOpen)

  return (
    <>
      <AuthMenu/>
      <NameInput/>
      <div className={`${styles.container} ${open ? styles.containerOpen : ''}`}>
        <div className={styles.innerContainer}>{props.children}</div>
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

  const bottomRef = useRef<HTMLDivElement | null>(null)

  // used to avoid stale state while streaming
  const pendingContentRef = useRef('')
  const abortRef = useRef<AbortController | null>(null)

  // prevent double-auto-generation on initial load / rerenders
  const autoRanRef = useRef(false)

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }

  const stopLLMStream = () => {
    abortRef.current?.abort()
    abortRef.current = null
  }

  const messages = useMemo(() => {
    return events
      .filter(e => e.type === 'message' && e.content)
      .slice()
      .sort((a, b) => a.seq - b.seq)
  }, [events])

  const buildModelMessages = (evs: ThreadEvent[]) => {
    return evs
      .filter(e => e.type === 'message' && e.content)
      .slice()
      .sort((a, b) => a.seq - b.seq)
      .map(e => ({
        role: e.role ?? 'user',
        content: e.content ?? ''
      }))
  }

  const startLLMStream = async (modelMessages: { role: string; content: string }[]) => {
    stopLLMStream()

    const ac = new AbortController()
    abortRef.current = ac

    pendingContentRef.current = ''
    setPendingAssistant({
      tempId: `tmp_${Date.now()}`,
      role: 'assistant',
      content: '',
      status: 'streaming'
    })
    scrollToBottom()

    const res = await fetch('http://127.0.0.1:4000/api/v1/llm/chat/stream', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      signal: ac.signal,
      body: JSON.stringify({
        modelId: 'poly:local:llama3.2',
        temperature: 0.7,
        messages: modelMessages
      })
    })

    if (!res.ok || !res.body) {
      const text = await res.text().catch(() => '')
      setPendingAssistant(prev =>
        prev ? { ...prev, status: 'error', content: text || `Stream failed (${res.status}).` } : null
      )
      return
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    try {
      while (true) {
        const { value, done } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        buffer = buffer.replaceAll('\r\n', '\n')

        let nl = buffer.indexOf('\n')
        while (nl !== -1) {
          const rawLine = buffer.slice(0, nl)
          buffer = buffer.slice(nl + 1)
          nl = buffer.indexOf('\n')

          const line = rawLine.trim()
          if (!line) continue

          let msg: NDJSONChunk
          try {
            msg = JSON.parse(line)
          } catch {
            console.error('Bad NDJSON line:', line)
            continue
          }

          if (msg.type === 'delta') {
            pendingContentRef.current += msg.delta ?? ''
            setPendingAssistant(prev => {
              const next =
                prev ??
                ({ tempId: `tmp_${Date.now()}`, role: 'assistant', content: '', status: 'streaming' } as const)
              return { ...next, content: pendingContentRef.current, status: 'streaming' }
            })
            scrollToBottom()
            continue
          }

          if (msg.type === 'error') {
            setPendingAssistant(prev =>
              prev
                ? { ...prev, status: 'error', content: msg.error ?? 'Something went wrong.' }
                : {
                    tempId: `tmp_${Date.now()}`,
                    role: 'assistant',
                    content: msg.error ?? 'Something went wrong.',
                    status: 'error'
                  }
            )
            continue
          }

          if (msg.type === 'done') {
            stopLLMStream()
            scrollToBottom()
            return
          }
        }
      }
    } catch {
      // aborted or network error
    }
  }

  const persistAssistantFromPending = async () => {
    if (!threadId) return

    const assistantText = pendingContentRef.current.trim()
    if (!assistantText) {
      setPendingAssistant(null)
      return
    }

    const createdAssistant = await apiFetch<ThreadEvent>(`/thread/${threadId}/event`, {
      method: 'POST',
      body: JSON.stringify({ content: assistantText, role: 'assistant' })
    })

    setEvents(prev => [...prev, createdAssistant])
    setPendingAssistant(null)
    pendingContentRef.current = ''
    scrollToBottom()
  }

  // Load thread events (+ auto-trigger LLM if only one initial user message).
  useEffect(() => {
    if (!threadId) return
    autoRanRef.current = false

    const load = async () => {
      setStatus('loading')
      try {
        const res = await apiFetch<GetEventsResponse>(`/thread/${threadId}/event`, { method: 'GET' })
        const loaded = Array.isArray(res.events) ? res.events : []

        setEvents(loaded)
        setPendingAssistant(null)
        pendingContentRef.current = ''
        setStatus('idle')
        scrollToBottom()

        // Auto-generate if this thread only has the initial user message.
        // (one message event AND role is user AND no assistant messages yet)
        const msgEvents = loaded
          .filter(e => e.type === 'message' && e.content)
          .slice()
          .sort((a, b) => a.seq - b.seq)

        const hasAssistant = msgEvents.some(e => e.role === 'assistant')
        const userCount = msgEvents.filter(e => (e.role ?? 'user') === 'user').length

        if (!autoRanRef.current && !hasAssistant && userCount === 1) {
          autoRanRef.current = true

          const modelMessages = buildModelMessages(loaded)
          await startLLMStream(modelMessages)
          await persistAssistantFromPending()
        }
      } catch {
        setStatus('error')
      }
    }

    load()
    return () => stopLLMStream()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadId])

  const sendMessage = async (text: string) => {
    if (!threadId) return
    const content = text.trim()
    if (!content) return

    try {
      // 1) persist user message
      const createdUser = await apiFetch<ThreadEvent>(`/thread/${threadId}/event`, {
        method: 'POST',
        body: JSON.stringify({ content })
      })

      setEvents(prev => [...prev, createdUser])
      scrollToBottom()

      // 2) stream assistant response
      const modelMessages = buildModelMessages([...events, createdUser])
      await startLLMStream(modelMessages)

      // 3) persist assistant message once streaming finishes
      await persistAssistantFromPending()
    } catch (err: any) {
      setPendingAssistant({
        tempId: `tmp_${Date.now()}`,
        role: 'assistant',
        content: err?.message ?? 'Failed to send message.',
        status: 'error'
      })
    }
  }

  return (
    <ChatPage>
      <div className={styles.gutter}></div>
      <div className={styles.chatWrapper}>
        <div className={styles.chatContainer}>
          <div className={styles.fadeBefore} />
          {status === 'loading' && <div>Loading…</div>}
          {status === 'error' && <div>Failed to load messages.</div>}

          {messages.map(e => (
            <Bubble key={e.id} e={e} />
          ))}

          {pendingAssistant && <PendingBubble p={pendingAssistant} />}
          <div ref={bottomRef} />
        </div>
        <div className={styles.fadeAfter} />
        <ChatBar onSubmit={sendMessage} />
      </div>
      <div className={styles.gutter}></div>
    </ChatPage>
  )
}

export default Page
