import { ThreadEvent } from '@/lib/chat/types'

export const messageEvents = (events: ThreadEvent[]) => {
  return events.filter(e => e.type === 'message' && e.content).slice().sort((a, b) => a.seq - b.seq)
}

export const buildModelMessages = (evs: ThreadEvent[]) => {
  return messageEvents(evs).map(e => ({
    role: e.role ?? 'user',
    content: e.content ?? ''
  }))
}
