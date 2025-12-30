import { authApiFetch } from '@/lib/api/api'
import { NextRequest, NextResponse } from 'next/server'

const LOGIN_URL = 'http://auth.lvh.me:3001/login'

export async function proxy(req: NextRequest) {
  const login = new URL(LOGIN_URL)
  login.searchParams.set('next', req.nextUrl.toString())

  const cookieHeader = req.headers.get('cookie') ?? ''
  const accessToken = req.cookies.get('access_token')?.value ?? ''

  console.log('[proxy] path', req.nextUrl.pathname)
  console.log('[proxy] has access_token', !!accessToken, 'len', accessToken.length)
  console.log('[proxy] cookieHeaderLen', cookieHeader.length)

  try {
    const session = await authApiFetch<any>('/session', {
      method: 'GET',
      headers: {
        // CRITICAL: forward the user cookies to the auth service
        cookie: cookieHeader
      },
      cache: 'no-store'
    })

    console.log('[proxy] session response', session)

    if (session?.status === 401) {
      console.log('[proxy] redirecting -> login (401)')
      return NextResponse.redirect(login)
    }

    return NextResponse.next()
  } catch (err: any) {
    console.log('[proxy] session fetch threw', err?.message ?? err)
    return NextResponse.redirect(login)
  }
}

export const config = {
  matcher: ['/thread/:path*', '/task/:path*']
}
