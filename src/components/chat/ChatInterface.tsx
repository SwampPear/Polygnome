'use client'

import ChatBar from '@/components/chat/ChatBar'
import { Bubble, PendingBubble } from '@/components/chat/ChatBubble'
import { apiFetch } from '@/lib/api/api'
import { NDJSONChunk, PendingAssistant, ThreadEvent } from '@/lib/chat/types'
import { useParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import styles from './ChatInterface.module.css'

type GetEventsResponse = {
  threadId: string
  events: ThreadEvent[]
}

const ChatInterface = () => {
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

  // Shows the pending bubble immediately (before any awaits)
  const beginPendingAssistant = () => {
    pendingContentRef.current = ''
    setPendingAssistant(prev => {
      if (prev?.status === 'streaming') return prev
      return {
        tempId: `tmp_${Date.now()}`,
        role: 'assistant',
        content: '',
        status: 'streaming'
      }
    })
    scrollToBottom()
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

    // ensure bubble is visible immediately
    beginPendingAssistant()

    const res = await fetch('http://api.lvh.me:4000/api/v1/llm/chat/stream', {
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

  // Load thread events for the current thread.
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
      } catch {
        setStatus('error')
      }
    }

    load()
    return () => stopLLMStream()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadId])

  // Kick off the initial assistant response (and show the pending bubble) once the first user
  // message is loaded from the API.
  useEffect(() => {
    if (!threadId) return
    if (autoRanRef.current) return
    if (status !== 'idle') return

    const threadEvents = events.filter(e => e.threadId === threadId)

    const msgEvents = threadEvents
      .filter(e => e.type === 'message' && e.content)
      .slice()
      .sort((a, b) => a.seq - b.seq)

    const hasAssistant = msgEvents.some(e => e.role === 'assistant')
    const userCount = msgEvents.filter(e => (e.role ?? 'user') === 'user').length
    const shouldAutoGenerate = !hasAssistant && userCount === 1

    if (!shouldAutoGenerate) return

    autoRanRef.current = true
    beginPendingAssistant()

    const modelMessages = buildModelMessages(threadEvents)
    void (async () => {
      try {
        await startLLMStream(modelMessages)
        await persistAssistantFromPending()
      } catch (err: any) {
        setPendingAssistant({
          tempId: `tmp_${Date.now()}`,
          role: 'assistant',
          content: err?.message ?? 'Failed to start assistant.',
          status: 'error'
        })
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, status, threadId])

  const sendMessage = async (text: string) => {
    if (!threadId) return
    const content = text.trim()
    if (!content) return

    try {
      const createdUser = await apiFetch<ThreadEvent>(`/thread/${threadId}/event`, {
        method: 'POST',
        body: JSON.stringify({ content })
      })

      setEvents(prev => [...prev, createdUser])
      scrollToBottom()

      // show pending instantly (same UX as initial auto-run)
      beginPendingAssistant()

      const modelMessages = buildModelMessages([...events, createdUser])
      await startLLMStream(modelMessages)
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
    <>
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
        <div className={styles.checkInfoToast}>
          AI is prone to errors. This is something we're working on. Verify important information.
        </div>
      </div>
      <div className={styles.gutter}></div>
    </>
  )
}

export default ChatInterface
