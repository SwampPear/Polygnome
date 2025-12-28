type ApiFetchOptions = Omit<RequestInit, 'headers'> & {
  headers?: Record<string, string>
}

const AUTH_API_BASE_URL = process.env.NEXT_PUBLIC_POLYGNOMIC_AUTH_API_BASE_URL
const API_BASE_URL = process.env.NEXT_PUBLIC_POLYGNOMIC_API_BASE_URL

// Standardized fetch wrapper for our API.
async function apiFetchWrapper<T> (baseUrl: string, path: string, opts: ApiFetchOptions = {}): Promise<T> {
  const res = await fetch(`${baseUrl}${path}`, {
    ...opts,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers ?? {})
    }
  })

  if (res.status === 204) return null as T

  return (await res.json()) as T
}

export async function apiFetch<T> (path: string, opts: ApiFetchOptions = {}): Promise<T> {
  if (!API_BASE_URL) throw new Error('POLYGNOMIC_API_BASE_URL is not set')

  const res = await apiFetchWrapper(API_BASE_URL, path, opts)

  return res as T
}

export async function authApiFetch<T> (path: string, opts: ApiFetchOptions = {}): Promise<T> {
  if (!AUTH_API_BASE_URL) throw new Error('POLYGNOMIC_API_BASE_URL is not set')

  const res = await apiFetchWrapper(AUTH_API_BASE_URL, path, opts)

  return res as T
}