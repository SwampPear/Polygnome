import { create } from 'zustand'
import { Thread, ThreadTitleMode } from '@/lib/thread/types'

type ThreadStore = {
  threads: Record<string, Thread>
  setThreads: (threads: Thread[]) => void
  upsertThread: (thread: Thread) => void
  updateTitle: (threadId: string, title: string, mode?: ThreadTitleMode, lastAutoTitleSeq?: number) => void
  markManual: (threadId: string) => void
  removeThread: (threadId: string) => void
}

export const useThreadStore = create<ThreadStore>((set, get) => ({
  threads: {},

  setThreads: threads =>
    set(state => {
      const next = { ...state.threads }
      threads.forEach(t => {
        if (!t?.id) return
        next[t.id] = { ...next[t.id], ...t }
      })
      return { threads: next }
    }),

  upsertThread: thread =>
    set(state => {
      if (!thread?.id) return state
      return {
        threads: {
          ...state.threads,
          [thread.id]: { ...state.threads[thread.id], ...thread }
        }
      }
    }),

  updateTitle: (threadId, title, mode, lastAutoTitleSeq) =>
    set(state => {
      if (!threadId) return state
      const prev = state.threads[threadId] ?? { id: threadId, title: '' }
      return {
        threads: {
          ...state.threads,
          [threadId]: {
            ...prev,
            title,
            titleMode: mode ?? prev.titleMode,
            lastAutoTitleSeq: lastAutoTitleSeq ?? prev.lastAutoTitleSeq
          }
        }
      }
    }),

  markManual: threadId =>
    set(state => {
      if (!threadId) return state
      const prev = state.threads[threadId]
      if (!prev) return state
      return {
        threads: {
          ...state.threads,
          [threadId]: { ...prev, titleMode: 'manual' }
        }
      }
    }),

  removeThread: threadId =>
    set(state => {
      if (!threadId) return state
      const next = { ...state.threads }
      delete next[threadId]
      return { threads: next }
    })
}))
