// proxy.ts (or src/proxy.ts)
import { apiFetch } from '@/lib/api/api'
import { NextRequest, NextResponse } from 'next/server'

const LOGIN_URL =
  process.env.POLYGNOMIC_AUTH_LOGIN_URL ?? 'http://auth.lvh.me:3001/login'

const bypass = (p: string) =>
  p === '/login' || p.startsWith('/_next') || p === '/favicon.ico'

const redirectToLogin = (req: NextRequest) => {
  const url = new URL(LOGIN_URL)
  url.searchParams.set('next', req.nextUrl.toString())
  return NextResponse.redirect(url)
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl
  if (bypass(pathname)) return NextResponse.next()

  // no token -> not authed
  if (!req.cookies.get('access_token')?.value) return redirectToLogin(req)

  // token exists -> verify session via your auth API
  const res: any = await apiFetch('/api/v1/auth/session', {
    method: 'GET',
    headers: {
      cookie: req.headers.get('cookie') ?? ''
    },
    cache: 'no-store'
  }).catch(() => null)

  if (!res || !res.ok) return redirectToLogin(req)

  return NextResponse.next()
}

export const config = {
  matcher: ['/thread/:path*', '/task/:path*']
}
