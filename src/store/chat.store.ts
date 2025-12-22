import { create } from 'zustand'

export type ChatRole = 'user' | 'assistant'

export type ChatMessage = {
  id: string
  role: ChatRole
  content: string
}

// Global chat state.
type ChatState = {
  messages: ChatMessage[]
  addMessage: ( message: ChatMessage ) => void
  clear: () => void
}

// Store for chat state.
export const useChatStore = create<ChatState>(( set ) => ({
  messages: [],
  addMessage: ( message ) => set(( s ) => ({ messages: [...s.messages, message] })),
  clear: () => set({ messages: [] })
}))
