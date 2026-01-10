import { authApiFetch } from '@/lib/api/api'
import { NextRequest, NextResponse } from 'next/server'

const LOGIN_URL = 'http://auth.lvh.me:3001/login'

export const proxy = async (req: NextRequest) => {
  const login = new URL(LOGIN_URL)
  login.searchParams.set('next', req.nextUrl.toString())

  const cookieHeader = req.headers.get('cookie') ?? ''

  try {
    const session = await authApiFetch<any>('/session', {
      method: 'GET',
      headers: {
        cookie: cookieHeader
      },
      cache: 'no-store'
    })

    // status unauthorized
    if (session?.status === 401) { // status unauthorized
      return NextResponse.redirect(login)
    }

    return NextResponse.next()
  } catch (err: any) {
    return NextResponse.redirect(login)
  }
}

export const config = {
  matcher: ['/thread/:path*', '/routine/:path*', '/task/:path*']
}
