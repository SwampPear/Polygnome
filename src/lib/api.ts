const API_BASE_URL = process.env.NEXT_PUBLIC_POLYGNOMIC_API_BASE_URL

type ApiFetchOptions = Omit<RequestInit, 'headers'> & {
  headers?: Record<string, string>
}

// Standardized fetch wrapper for our API.
export async function apiFetch<T> (path: string, opts: ApiFetchOptions = {}): Promise<T> {
  if (!API_BASE_URL) throw new Error('POLYGNOMIC_API_BASE_URL is not set')

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...opts,
    credentials: 'include', // critical for cookie sessions (especially cross-origin)
    headers: {
      'Content-Type': 'application/json', // standard format is JSON
      ...(opts.headers ?? {})
    }
  })

  if (res.status === 204) return null as T

  // best-effort response body for debugging
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw Object.assign(new Error(`API ${res.status}: ${text || res.statusText}`), {
      status: res.status
    })
  }

  return (await res.json()) as T
}
