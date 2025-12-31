'use client'

import { useAuth } from '@/components/auth/AuthProvider'
import AuthMenu from '@/components/layout/menu/auth/AuthMenu'
import { TaskSearchBubble } from '@/components/thread/ChatBubble'
import { apiFetch } from '@/lib/api/api'
import { useUIStore } from '@/store/ui.store'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTypewriter } from '../../../../components/thread/chatbar/useTypewriter'
import ChatBar from '../../../../components/thread/chatbar/Chatbar'
import styles from './page.module.css'

type TaskSummary = {
  id: string
  title: string
}

type GetTasksResponse = {
  tasks: TaskSummary[]
}

const CTA_PHRASES = [
  "What's up?",
  'What are we building today?',
  'Drop a thought',
  'Ask me anything',
  'Want to brainstorm?'
]

const Page = () => {
  const open = useUIStore(s => s.sidebarOpen)
  const router = useRouter()
  const { status } = useAuth()
  const [isCreating, setIsCreating] = useState(false)
  const [showTaskSearch, setShowTaskSearch] = useState(false)
  const [taskOptions, setTaskOptions] = useState<TaskSummary[]>([])
  const [taskStatus, setTaskStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [taskQuery, setTaskQuery] = useState('')
  const taskLoadRef = useRef(false)
  const { text: ctaText } = useTypewriter(CTA_PHRASES)

  const filteredTasks = useMemo(() => {
    const q = taskQuery.trim().toLowerCase()
    if (!q) return taskOptions
    return taskOptions.filter(t => (t.title ?? '').toLowerCase().includes(q))
  }, [taskOptions, taskQuery])

  useEffect(() => {
    if (status === 'guest') router.replace('/auth/login')
  }, [status, router])

  const ensureTasksLoaded = useCallback(async () => {
    if (taskLoadRef.current) return
    taskLoadRef.current = true
    setTaskStatus('loading')
    try {
      const res = await apiFetch<GetTasksResponse>('/task', { method: 'GET' })
      setTaskOptions(Array.isArray(res.tasks) ? res.tasks : [])
      setTaskStatus('idle')
    } catch {
      setTaskStatus('error')
    }
  }, [])

  const createThread = useCallback(
    async (initialMessage: string) => {
      if (isCreating) return
      setIsCreating(true)

      try {
        const res: any = await apiFetch<any>('/thread', { 
          method: 'POST',
          body: JSON.stringify({ message: initialMessage })
        })

        const threadId = res?.thread?.id
        if (!threadId) throw new Error('missing thread id')

        router.push(`/thread/${threadId}`)
      } catch (err: any) {
        alert(err)
      } finally {
        setIsCreating(false)
      }
    },
    [router, isCreating]
  )

  const createThreadWithTask = useCallback(
    async (task: TaskSummary) => {
      if (isCreating) return
      setIsCreating(true)

      try {
        const res: any = await apiFetch<any>('/thread', { 
          method: 'POST',
          body: JSON.stringify({
            message: '',
            type: 'task',
            role: 'system',
            payload: {
              kind: 'task-selection',
              taskId: task.id,
              taskTitle: task.title ?? ''
            }
          })
        })

        const threadId = res?.thread?.id
        if (!threadId) throw new Error('missing thread id')

        router.push(`/thread/${threadId}`)
      } catch (err: any) {
        alert(err)
      } finally {
        setIsCreating(false)
      }
    },
    [isCreating, router]
  )

  // Only render the page once auth state is resolved and authed.
  if (status !== 'authed') return null

  return (
    <>
      <AuthMenu absolute/>
      <div className={`${styles.wrapper} ${open ? styles.wrapperShifted : ''}`}>
        <div className={styles.chatWrapper}>
          <div className={styles.newToast}>
            <span className={styles.typewriter}>
              <span>{ctaText}</span>
            </span>
          </div>

          {showTaskSearch && (
            <TaskSearchBubble
              query={taskQuery}
              tasks={filteredTasks}
              loading={taskStatus === 'loading'}
              error={taskStatus === 'error'}
              onQueryChange={setTaskQuery}
              onSelect={t => {
                setShowTaskSearch(false)
                void createThreadWithTask(t)
              }}
              onClose={() => setShowTaskSearch(false)}
            />
          )}

          <ChatBar
            disabled={isCreating}
            onSubmit={createThread}
            onTaskClick={() => {
              void ensureTasksLoaded()
              setShowTaskSearch(true)
            }}
          />
        </div>
      </div>
    </>
    
  )
}

export default Page
