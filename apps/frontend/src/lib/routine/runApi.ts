import { apiFetch, resolveApiBaseUrl } from '@/lib/api/api'
import type { ExecutionContextMessage } from '@/lib/thread/executionContext'
import { RunEvent, RunStateResponse } from './runTypes'

export async function startRun(
  routineId: string,
  threadId: string,
  messageContext?: ExecutionContextMessage[]
) {
  return await apiFetch<RunStateResponse>(`/routine/${routineId}/run`, {
    method: 'POST',
    body: JSON.stringify({
      threadId,
      ...(messageContext && messageContext.length > 0 ? { messageContext } : {})
    })
  })
}

export async function pauseRun(runId: string) {
  return await apiFetch<RunStateResponse>(`/run/${runId}/pause`, { method: 'POST' })
}

export async function resumeRun(runId: string) {
  return await apiFetch<RunStateResponse>(`/run/${runId}/resume`, { method: 'POST' })
}

export async function cancelRun(runId: string) {
  return await apiFetch<RunStateResponse>(`/run/${runId}/cancel`, { method: 'POST' })
}

export async function getRun(runId: string) {
  return await apiFetch<RunStateResponse>(`/run/${runId}`, { method: 'GET' })
}

export const subscribeRunEvents = (runId: string, onEvent: (evt: RunEvent) => void) => {
  const baseUrl = resolveApiBaseUrl()
  if (!baseUrl) throw new Error('POLYGNOMIC_API_BASE_URL is not set')

  const url = `${baseUrl}/run/${runId}/events`
  const source = new EventSource(url)
  const names = [
    'run.created',
    'run.started',
    'run.paused',
    'run.resumed',
    'run.canceled',
    'run.failed',
    'run.succeeded',
    'node.started',
    'node.log',
    'node.completed',
    'node.failed'
  ]

  const handler = (ev: MessageEvent) => {
    if (!ev.data) return
    try {
      const parsed = JSON.parse(ev.data) as RunEvent
      const eventName = (ev as any).type || parsed.event
      onEvent({ ...parsed, event: parsed.event ?? eventName })
    } catch {
      // ignore malformed
    }
  }

  names.forEach(name => source.addEventListener(name, handler))
  source.onmessage = handler

  const cleanup = () => {
    names.forEach(name => source.removeEventListener(name, handler))
    source.close()
  }

  return cleanup
}
