'use client'

import { useAuth } from '@/components/auth/AuthProvider'
import AuthMenu from '@/components/layout/menu/auth/AuthMenu'
import { RoutineSearchBubble } from '@/components/thread/ChatBubble'
import { apiFetch } from '@/lib/api/api'
import { useUIStore } from '@/store/ui.store'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTypewriter } from '../../../../components/thread/chatbar/useTypewriter'
import ChatBar from '../../../../components/thread/chatbar/Chatbar'
import styles from './page.module.css'

type RoutineSummary = {
  id: string
  title: string
}

type GetRoutinesResponse = {
  routines: RoutineSummary[]
  tasks?: RoutineSummary[]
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
  const [showRoutineSearch, setShowRoutineSearch] = useState(false)
  const [routineOptions, setRoutineOptions] = useState<RoutineSummary[]>([])
  const [routineStatus, setRoutineStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [routineQuery, setRoutineQuery] = useState('')
  const routineLoadRef = useRef(false)
  const { text: ctaText } = useTypewriter(CTA_PHRASES)

  const filteredRoutines = useMemo(() => {
    const q = routineQuery.trim().toLowerCase()
    if (!q) return routineOptions
    return routineOptions.filter(t => (t.title ?? '').toLowerCase().includes(q))
  }, [routineOptions, routineQuery])

  useEffect(() => {
    if (status === 'guest') router.replace('/auth/login')
  }, [status, router])

  const ensureRoutinesLoaded = useCallback(async () => {
    if (routineLoadRef.current) return
    routineLoadRef.current = true
    setRoutineStatus('loading')
    try {
      const res = await apiFetch<GetRoutinesResponse>('/routine', { method: 'GET' })
      const routines = Array.isArray(res.routines) ? res.routines : Array.isArray(res.tasks) ? res.tasks : []
      setRoutineOptions(routines)
      setRoutineStatus('idle')
    } catch {
      setRoutineStatus('error')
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

  const createThreadWithRoutine = useCallback(
    async (routine: RoutineSummary) => {
      if (isCreating) return
      setIsCreating(true)

      try {
        const res: any = await apiFetch<any>('/thread', { 
          method: 'POST',
          body: JSON.stringify({
            message: '',
            type: 'routine',
            role: 'system',
            payload: {
              kind: 'routine-selection',
              routineId: routine.id,
              routineTitle: routine.title ?? ''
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

          {showRoutineSearch && (
            <RoutineSearchBubble
              query={routineQuery}
              routines={filteredRoutines}
              loading={routineStatus === 'loading'}
              error={routineStatus === 'error'}
              onQueryChange={setRoutineQuery}
              onSelect={r => {
                setShowRoutineSearch(false)
                void createThreadWithRoutine(r)
              }}
              onClose={() => setShowRoutineSearch(false)}
            />
          )}

          <ChatBar
            disabled={isCreating}
            onSubmit={createThread}
            onRoutineClick={() => {
              void ensureRoutinesLoaded()
              setShowRoutineSearch(true)
            }}
          />
        </div>
      </div>
    </>
    
  )
}

export default Page
