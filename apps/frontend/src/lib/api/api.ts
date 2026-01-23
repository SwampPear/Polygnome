type ApiFetchOptions = Omit<RequestInit, 'headers'> & {
  headers?: Record<string, string>
}

const ENV_API_BASE_URL = process.env.NEXT_PUBLIC_POLYGNOMIC_API_BASE_URL
const DEV_DEFAULT_PORT = process.env.NEXT_PUBLIC_POLYGNOMIC_API_PORT ?? '4000'

export const resolveApiBaseUrl = () => {
  if (ENV_API_BASE_URL) return ENV_API_BASE_URL

  if (typeof window !== 'undefined') {
    const win = window as typeof window & {
      polygnomic?: { apiBaseUrl?: string }
      __POLYGNOMIC_API_BASE_URL__?: string
    }
    if (win.polygnomic?.apiBaseUrl) return win.polygnomic.apiBaseUrl
    if (win.__POLYGNOMIC_API_BASE_URL__) return win.__POLYGNOMIC_API_BASE_URL__
  }

  if (process.env.NODE_ENV === 'development') {
    return `http://127.0.0.1:${DEV_DEFAULT_PORT}/api/v1`
  }

  return null
}

export const API_BASE_URL = resolveApiBaseUrl()

// Standardized fetch wrapper for our API.
async function apiFetchWrapper<T>(
  baseUrl: string,
  path: string,
  opts: ApiFetchOptions = {}
): Promise<T> {
  const res = await fetch(`${baseUrl}${path}`, {
    ...opts,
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
  const baseUrl = resolveApiBaseUrl()
  if (!baseUrl) throw new Error('POLYGNOMIC_API_BASE_URL is not set')
  return await apiFetchWrapper<T>(baseUrl, path, opts)
}
