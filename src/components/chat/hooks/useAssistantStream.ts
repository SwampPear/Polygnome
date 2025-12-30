import { apiFetch } from '@/lib/api/api'
import { NDJSONChunk, PendingAssistant, ThreadEvent } from '@/lib/chat/types'
import { useCallback, useEffect, useRef, useState } from 'react'

type AssistantStreamArgs = {
  threadId: string
  onAssistantCreated: (event: ThreadEvent) => void
  scrollToBottom: () => void
}

type ModelMessage = { role: string; content: string }

export const useAssistantStream = ({ threadId, onAssistantCreated, scrollToBottom }: AssistantStreamArgs) => {
  const [pendingAssistant, setPendingAssistant] = useState<PendingAssistant | null>(null)

  const pendingContentRef = useRef('')
  const abortRef = useRef<AbortController | null>(null)

  const stopLLMStream = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
  }, [])

  // Shows the pending bubble immediately (before any awaits)
  const beginPendingAssistant = useCallback(() => {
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
  }, [scrollToBottom])

  const startLLMStream = useCallback(
    async (modelMessages: ModelMessage[]) => {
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
    },
    [beginPendingAssistant, scrollToBottom, stopLLMStream]
  )

  const persistAssistantFromPending = useCallback(async () => {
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

    onAssistantCreated(createdAssistant)
    setPendingAssistant(null)
    pendingContentRef.current = ''
    scrollToBottom()
  }, [onAssistantCreated, scrollToBottom, threadId])

  const streamAssistant = useCallback(
    async (modelMessages: ModelMessage[]) => {
      await startLLMStream(modelMessages)
      await persistAssistantFromPending()
    },
    [persistAssistantFromPending, startLLMStream]
  )

  useEffect(() => {
    return () => stopLLMStream()
  }, [stopLLMStream])

  return {
    pendingAssistant,
    setPendingAssistant,
    beginPendingAssistant,
    streamAssistant,
    stopLLMStream
  }
}
