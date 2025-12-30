'use client'

import ChatBar from '@/components/chat/ChatBar'
import { Bubble, PendingBubble, TaskSearchBubble, TaskSelectionBubble } from '@/components/chat/ChatBubble'
import { apiFetch } from '@/lib/api/api'
import { ThreadEvent } from '@/lib/chat/types'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import styles from './ChatInterface.module.css'
import { useAssistantStream } from './hooks/useAssistantStream'
import { useTaskEvents } from './hooks/useTaskEvents'
import { buildModelMessages, messageEvents, threadEventsForId } from './utils'

type GetEventsResponse = {
  threadId: string
  events: ThreadEvent[]
}

const ChatInterface = () => {
  const params = useParams<{ slug: string }>()
  const threadId = useMemo(() => params?.slug ?? '', [params])

  const [events, setEvents] = useState<ThreadEvent[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')

  const bottomRef = useRef<HTMLDivElement | null>(null)

  // prevent double-auto-generation on initial load / rerenders
  const autoRanRef = useRef(false)

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [])

  const addEvent = useCallback((event: ThreadEvent) => {
    setEvents(prev => [...prev, event])
  }, [])

  const displayEvents = useMemo(() => threadEventsForId(events, threadId), [events, threadId])
  const threadMessages = useMemo(() => messageEvents(displayEvents), [displayEvents])

  const {
    pendingAssistant,
    setPendingAssistant,
    beginPendingAssistant,
    streamAssistant,
    stopLLMStream
  } = useAssistantStream({
    threadId,
    onAssistantCreated: addEvent,
    scrollToBottom
  })

  const {
    taskQuery,
    setTaskQuery,
    filteredTasks,
    taskStatus,
    taskDetails,
    executingNodeIds,
    latestTaskSelection,
    lastUserMessageSeq,
    ensureTasksLoaded,
    createTaskEvent,
    handleTaskSelect,
    parseTaskSelectionPayload,
    isTaskSelection
  } = useTaskEvents({ threadId, displayEvents, onAddEvent: addEvent, scrollToBottom })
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

    const msgEvents = threadMessages
    const hasAssistant = msgEvents.some(e => e.role === 'assistant')
    const userCount = msgEvents.filter(e => (e.role ?? 'user') === 'user').length
    const shouldAutoGenerate = !hasAssistant && userCount === 1

    if (!shouldAutoGenerate) return

    autoRanRef.current = true
    beginPendingAssistant()

    const modelMessages = buildModelMessages(displayEvents)
    void (async () => {
      try {
        await streamAssistant(modelMessages)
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

      // Remove any pending task search bubbles when a user sends a message before selection.
      setEvents(prev => [
        ...prev.filter(e => !(e.type === 'task' && !isTaskSelection(e))),
        createdUser
      ])
      scrollToBottom()

      // show pending instantly (same UX as initial auto-run)
      beginPendingAssistant()

      const modelMessages = buildModelMessages([...displayEvents, createdUser])
      await streamAssistant(modelMessages)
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

          {displayEvents.map(e => {
            if (e.type === 'task') {
              const payload = parseTaskSelectionPayload(e)

              if (payload?.kind === 'task-selection') {
                const detail = payload.taskId ? taskDetails[payload.taskId] : undefined
                return (
                  <TaskSelectionBubble
                    key={e.id}
                    taskTitle={payload.taskTitle ?? ''}
                    nodes={detail?.nodes}
                    status={detail?.status ?? (payload.taskId ? 'loading' : 'idle')}
                    executingNodeIds={executingNodeIds}
                  />
                )
              }

              // Hide search bubbles superseded by a later selection.
              if (latestTaskSelection && e.seq < latestTaskSelection.seq) {
                return null
              }

              // Hide if a user message occurred after this search and before any selection.
              if (lastUserMessageSeq && lastUserMessageSeq > e.seq && (!latestTaskSelection || lastUserMessageSeq < latestTaskSelection.seq)) {
                return null
              }

              return (
                <TaskSearchBubble
                  key={e.id}
                  query={taskQuery}
                  tasks={filteredTasks}
                  loading={taskStatus === 'loading'}
                  error={taskStatus === 'error'}
                  onQueryChange={setTaskQuery}
                  onSelect={handleTaskSelect}
                />
              )
            }

            if (e.type === 'message' && e.content) {
              return <Bubble key={e.id} e={e} />
            }

            return null
          })}

          {pendingAssistant && <PendingBubble p={pendingAssistant} />}
          <div ref={bottomRef} />
        </div>
        <div className={styles.fadeAfter} />
        <ChatBar
          onSubmit={sendMessage}
          onTaskClick={() => {
            void ensureTasksLoaded()
            void createTaskEvent()
          }}
        />
        <div className={styles.checkInfoToast}>
          AI is prone to errors. This is something we're working on. Verify important information.
        </div>
      </div>
      <div className={styles.gutter}></div>
    </>
  )
}

export default ChatInterface
