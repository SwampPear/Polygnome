import { apiFetch } from '@/lib/api/api'
import { ThreadEvent } from '@/lib/chat/types'
import { Thread } from '@/lib/thread/types'
import { useThreadStore } from '@/store/thread.store'
import { useCallback, useEffect, useMemo, useRef } from 'react'

type AutoTitleResponse = {
  title: string
  thread: Thread
  updated: boolean
  usedSeq?: number
}

const MIN_USER_MESSAGES = 2
const DEBOUNCE_MS = 6500
const DEFAULT_TITLES = ['untitled', 'new thread']

type AutoTitleArgs = {
  threadId: string
  events: ThreadEvent[]
}

export const useAutoTitle = ({ threadId, events }: AutoTitleArgs) => {
  const thread = useThreadStore(s => (threadId ? s.threads[threadId] : undefined))
  const upsertThread = useThreadStore(s => s.upsertThread)

  const timerRef = useRef<Record<string, number>>({})
  const inflightRef = useRef<Record<string, boolean>>({})
  const requestRef = useRef<Record<string, number>>({})
  const lastAttemptSeqRef = useRef<Record<string, number>>({})
  const latestSeqRef = useRef<Record<string, number>>({})

  const userMessages = useMemo(() => {
    return events.filter(e => (e.role ?? 'user') === 'user')
  }, [events])

  const latestUser = useMemo(() => {
    if (userMessages.length === 0) return null
    return userMessages[userMessages.length - 1]
  }, [userMessages])

  useEffect(() => {
    if (!threadId) return
    latestSeqRef.current[threadId] = latestUser?.seq ?? 0
  }, [threadId, latestUser?.seq])

  const clearTimer = useCallback(
    (tid: string) => {
      const t = timerRef.current[tid]
      if (t) {
        window.clearTimeout(t)
        delete timerRef.current[tid]
      }
    },
    [timerRef]
  )

  const runAutoTitle = useCallback(
    async (tid: string, latestSeq: number) => {
      if (!tid) return
      if (inflightRef.current[tid]) return

      inflightRef.current[tid] = true
      const reqId = Date.now()
      requestRef.current[tid] = reqId

      try {
        const res = await apiFetch<AutoTitleResponse>(`/thread/${tid}/title/auto`, {
          method: 'POST',
          body: JSON.stringify({ latestSeq })
        })

        lastAttemptSeqRef.current[tid] = latestSeq

        if (requestRef.current[tid] !== reqId) return
        const currentLatest = latestSeqRef.current[tid] ?? 0
        if (res?.usedSeq && currentLatest > res.usedSeq) return
        if (res?.thread) {
          upsertThread(res.thread)
        }
      } catch {
        lastAttemptSeqRef.current[tid] = latestSeq
      } finally {
        inflightRef.current[tid] = false
      }
    },
    [upsertThread]
  )

  useEffect(() => {
    if (!threadId) return

    const title = (thread?.title ?? '').trim()
    const lowerTitle = title.toLowerCase()
    const isDefault = !title || DEFAULT_TITLES.includes(lowerTitle)
    const mode = thread?.titleMode ?? ''
    const inferredManual = !mode && !isDefault
    const eligibleTitle = !inferredManual && mode !== 'manual' && (isDefault || mode === 'auto')

    if (!eligibleTitle) {
      clearTimer(threadId)
      return
    }

    if (!latestUser) {
      clearTimer(threadId)
      return
    }

    if (userMessages.length < MIN_USER_MESSAGES) {
      clearTimer(threadId)
      return
    }

    if ((thread?.lastAutoTitleSeq ?? 0) >= latestUser.seq) {
      clearTimer(threadId)
      return
    }

    if ((lastAttemptSeqRef.current[threadId] ?? 0) >= latestUser.seq) {
      clearTimer(threadId)
      return
    }

    const content = (latestUser.content ?? '').trim()
    if (content.length < 3) {
      clearTimer(threadId)
      return
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      clearTimer(threadId)
      return
    }

    clearTimer(threadId)
    timerRef.current[threadId] = window.setTimeout(() => {
      void runAutoTitle(threadId, latestUser.seq)
    }, DEBOUNCE_MS)

    return () => clearTimer(threadId)
  }, [clearTimer, latestUser, runAutoTitle, thread, threadId, userMessages.length])
}
