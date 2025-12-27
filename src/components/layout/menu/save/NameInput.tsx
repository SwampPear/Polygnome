'use client'

import { apiFetch } from '@/lib/api/api'
import { useUIStore } from '@/store/ui.store'
import { useParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import styles from './NameInput.module.css'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

type Thread = {
  id: string
  title: string
}

const NameInput = () => {
  const open = useUIStore(s => s.sidebarOpen)
  const params = useParams<{ slug: string }>()
  const threadId = useMemo(() => params?.slug ?? '', [params])

  const [value, setValue] = useState('Untitled')
  const [saving, setSaving] = useState(false)

  const minCh = 7
  const maxCh = 32

  const width = useMemo(() => {
    const ch = clamp(value.length + 1, minCh, maxCh)
    return `${ch}ch`
  }, [value])

  // debounce save
  const timerRef = useRef<number | null>(null)
  const lastSavedRef = useRef<string>('Untitled')
  const hydratedRef = useRef(false)

  // load thread title (initial hydrate)
  useEffect(() => {
    if (!threadId) return

    let cancelled = false

    ;(async () => {
      try {
        const res = await apiFetch<{ thread: Thread }>(`/thread/${threadId}`, { method: 'GET' })
        const title = (res?.thread?.title ?? '').trim() || 'Untitled'

        if (cancelled) return

        hydratedRef.current = true
        lastSavedRef.current = title
        setValue(title)
      } catch {
        // keep default Untitled
        hydratedRef.current = true
      }
    })()

    return () => {
      cancelled = true
    }
  }, [threadId])

  // save title (debounced)
  useEffect(() => {
    if (!threadId) return
    if (!hydratedRef.current) return
    if (value === lastSavedRef.current) return

    if (timerRef.current) window.clearTimeout(timerRef.current)

    timerRef.current = window.setTimeout(async () => {
      const next = value.trim()
      if (!next || next === lastSavedRef.current) return

      setSaving(true)
      try {
        await apiFetch(`/thread/${threadId}`, {
          method: 'PATCH',
          body: JSON.stringify({ title: next })
        })
        lastSavedRef.current = next
      } finally {
        setSaving(false)
      }
    }, 450)

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [value, threadId])

  return (
    <input
      className={`${styles.input} ${open ? styles.inputShifted : ''} ${saving ? styles.saving : ''}`}
      value={value}
      onChange={e => setValue(e.target.value)}
      onBlur={() => setValue(v => v.trim() || 'Untitled')}
      style={{ width, maxWidth: '160px' }}
    />
  )
}

export default NameInput
