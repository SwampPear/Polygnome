type ApiFetchOptions = Omit<RequestInit, 'headers'> & {
  headers?: Record<string, string>
}

const AUTH_API_BASE_URL = process.env.NEXT_PUBLIC_POLYGNOMIC_AUTH_API_BASE_URL
export const API_BASE_URL = process.env.NEXT_PUBLIC_POLYGNOMIC_API_BASE_URL

// Standardized fetch wrapper for our API.
async function apiFetchWrapper<T>(
  baseUrl: string,
  path: string,
  opts: ApiFetchOptions = {}
): Promise<T> {
  const res = await fetch(`${baseUrl}${path}`, {
    ...opts,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers ?? {})
    }
  })

  if (res.status === 204) return null as T

  // best-effort JSON parse (some errors / non-json responses happen)
  const contentType = res.headers.get('content-type') ?? ''
  const isJson = contentType.includes('application/json')

  const data: any = isJson ? await res.json() : await res.text()

  // If the response is an object, ensure `status` exists using HTTP status code.
  if (data && typeof data === 'object' && data.status == null) {
    data.status = res.status
  }

  return data as T
}

export async function apiFetch<T>(path: string, opts: ApiFetchOptions = {}): Promise<T> {
  if (!API_BASE_URL) throw new Error('POLYGNOMIC_API_BASE_URL is not set')
  return await apiFetchWrapper<T>(API_BASE_URL, path, opts)
}

export async function authApiFetch<T>(path: string, opts: ApiFetchOptions = {}): Promise<T> {
  if (!AUTH_API_BASE_URL) throw new Error('POLYGNOMIC_API_BASE_URL is not set')
  return await apiFetchWrapper<T>(AUTH_API_BASE_URL, path, opts)
}
