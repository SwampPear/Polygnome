import { apiFetch, resolveApiBaseUrl } from "@/lib/api/api"
import { CodeOutputChunk, NDJSONChunk, PendingAssistant, ThreadEvent } from "@/lib/chat/types"
import { useCallback, useEffect, useRef, useState } from "react"

type AssistantStreamArgs = {
  threadId: string
  onAssistantCreated: (event: ThreadEvent) => void
  scrollToBottom: () => void
}

type ModelMessage = { role: string; content: string }

export const useAssistantStream = ({ threadId, onAssistantCreated, scrollToBottom }: AssistantStreamArgs) => {
  const [pendingAssistant, setPendingAssistant] = useState<PendingAssistant | null>(null)

  const pendingContentRef = useRef('')
  const pendingCodeOutputsRef = useRef<CodeOutputChunk[]>([])
  const outputCounterRef = useRef(0)
  const abortRef = useRef<AbortController | null>(null)

  const stopLLMStream = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
  }, [])

  const nextOutputId = useCallback(() => {
    outputCounterRef.current += 1
    return `out_${Date.now()}_${outputCounterRef.current}`
  }, [])

  const appendOutputChunk = useCallback((chunk: CodeOutputChunk) => {
    const current = pendingCodeOutputsRef.current
    const last = current[current.length - 1]
    // Coalesce adjacent chunks from the same stream to keep updates cheap.
    if(last && last.stream === chunk.stream && last.lang === chunk.lang) {
      pendingCodeOutputsRef.current = [
        ...current.slice(0, -1),
        { ...last, text: `${last.text}${chunk.text}` }
      ]
      return
    }
    pendingCodeOutputsRef.current = [...current, chunk]
  }, [])

  // Shows the pending bubble immediately (before any awaits)
  const beginPendingAssistant = useCallback(() => {
    pendingContentRef.current = ''
    pendingCodeOutputsRef.current = []
    outputCounterRef.current = 0
    setPendingAssistant(prev => {
      if (prev?.status === 'streaming') return prev
      return {
        tempId: `tmp_${Date.now()}`,
        role: 'assistant',
        content: '',
        status: 'streaming',
        codeOutputs: []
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

      const baseUrl = resolveApiBaseUrl()
      if (!baseUrl) {
        setPendingAssistant(prev =>
          prev
            ? { ...prev, status: 'error', content: 'POLYGNOMIC_API_BASE_URL is not set.' }
            : {
                tempId: `tmp_${Date.now()}`,
                role: 'assistant',
                content: 'POLYGNOMIC_API_BASE_URL is not set.',
                status: 'error',
                codeOutputs: []
              }
        )
        return
      }

      const res = await fetch(`${baseUrl}/llm/chat/stream`, {
        method: 'POST',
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

            if (msg.type === "code_output" || msg.type === "tool_output") {
              // Keep streamed output in a separate buffer so it never mixes into markdown content.
              const text = typeof msg.text === "string" ? msg.text : ""
              if(!text) continue
              const stream = msg.stream === "stdout" || msg.stream === "stderr" ? msg.stream : undefined
              const lang = typeof msg.lang === "string" ? msg.lang : undefined
              appendOutputChunk({
                id: nextOutputId(),
                text,
                stream,
                lang
              })
              setPendingAssistant(prev => {
                const next =
                  prev ??
                  ({ tempId: `tmp_${Date.now()}`, role: "assistant", content: "", status: "streaming" } as const)
                return { ...next, codeOutputs: pendingCodeOutputsRef.current }
              })
              scrollToBottom()
              continue
            }

            if (msg.type === 'delta') {
              pendingContentRef.current += msg.delta ?? ''
              setPendingAssistant(prev => {
                const next =
                  prev ??
                  ({ tempId: `tmp_${Date.now()}`, role: 'assistant', content: '', status: 'streaming' } as const)
                return {
                  ...next,
                  content: pendingContentRef.current,
                  status: 'streaming',
                  codeOutputs: pendingCodeOutputsRef.current
                }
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
                      status: 'error',
                      codeOutputs: pendingCodeOutputsRef.current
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
    [appendOutputChunk, beginPendingAssistant, nextOutputId, scrollToBottom, stopLLMStream]
  )

  const persistAssistantFromPending = useCallback(async () => {
    if (!threadId) return

    const assistantText = pendingContentRef.current.trim()
    if (!assistantText && pendingCodeOutputsRef.current.length === 0) {
      setPendingAssistant(null)
      return
    }

    const createdAssistant = await apiFetch<ThreadEvent>(`/thread/${threadId}/event`, {
      method: 'POST',
      body: JSON.stringify({ content: assistantText, role: 'assistant' })
    })

    const outputChunks = pendingCodeOutputsRef.current
    const hydrated =
      outputChunks.length > 0 ? { ...createdAssistant, codeOutputs: outputChunks } : createdAssistant

    onAssistantCreated(hydrated)
    setPendingAssistant(null)
    pendingContentRef.current = ''
    pendingCodeOutputsRef.current = []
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
