'use client'

import { apiFetch } from '@/lib/api/api'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'

const Page = () => {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setLoading(true)

    try {
      await apiFetch<null>('/auth/signup', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      })

      // mimic login page behavior: after signup, route into app
      router.replace('/thread/new')
      router.refresh()
    } catch (err: any) {
      setError(err?.message ?? 'Signup failed')
      setLoading(false)
    }
  }

  return (
    <div style={{ maxWidth: 360, margin: '10vh auto', padding: 16 }}>
      <h1>Sign up</h1>

      <form onSubmit={onSubmit} style={{ display: 'grid', gap: 10 }}>
        <label style={{ display: 'grid', gap: 6 }}>
          <span>Email</span>
          <input
            type='email'
            value={email}
            onChange={e => setEmail(e.target.value)}
            autoComplete='email'
            required
            disabled={loading}
          />
        </label>

        <label style={{ display: 'grid', gap: 6 }}>
          <span>Password</span>
          <input
            type='password'
            value={password}
            onChange={e => setPassword(e.target.value)}
            autoComplete='new-password'
            required
            disabled={loading}
          />
        </label>

        <label style={{ display: 'grid', gap: 6 }}>
          <span>Confirm password</span>
          <input
            type='password'
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            autoComplete='new-password'
            required
            disabled={loading}
          />
        </label>

        <button type='submit' disabled={loading}>
          {loading ? 'Creating account…' : 'Create account'}
        </button>

        {error && <div>{error}</div>}
      </form>
      <div>Have an account? <Link href="/login">Log In</Link></div>
    </div>
  )
}

export default Page
