'use client'

import { apiFetch } from '@/lib/api/api'
import { useParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import styles from './NameInput.module.css'

// Clamps a number between two others.
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/**
 * Generic, reusable NameInput.
 * - Handles: value state, hydrate, debounced save, width calc, blur trim, saving flag.
 * - Takes: load/save as injected behavior.
 */
type NameInputProps = {
  className?: string
  initialValue?: string
  placeholder?: string
  debounceMs?: number
  minCh?: number
  maxCh?: number
  maxWidthPx?: number
  style?: React.CSSProperties

  // Specialized behavior injected by wrapper components
  load?: () => Promise<string | null>
  save?: (next: string) => Promise<void>

  // Optional: let a wrapper control extra classes (like open shift)
  savingClassName?: string
}

export const NameInput = ({
  className,
  initialValue = 'Untitled',
  placeholder = 'Untitled',
  debounceMs = 450,
  minCh = 7,
  maxCh = 32,
  maxWidthPx = 160,
  style,
  load,
  save,
  savingClassName
}: NameInputProps) => {
  const [value, setValue] = useState(initialValue)
  const [saving, setSaving] = useState(false)

  const width = useMemo(() => {
    const ch = clamp(value.length + 1, minCh, maxCh)
    return `${ch}ch`
  }, [value, minCh, maxCh])

  const timerRef = useRef<number | null>(null)
  const lastSavedRef = useRef<string>(initialValue)
  const hydratedRef = useRef(false)

  // initial hydrate
  useEffect(() => {
    let cancelled = false

    // no loader? considered hydrated immediately
    if (!load) {
      hydratedRef.current = true
      lastSavedRef.current = initialValue
      setValue(initialValue)
      return
    }

    ;(async () => {
      try {
        const next = ((await load()) ?? '').trim() || placeholder
        if (cancelled) return

        hydratedRef.current = true
        lastSavedRef.current = next
        setValue(next)
      } catch {
        hydratedRef.current = true
      }
    })()

    return () => {
      cancelled = true
    }
  }, [load, initialValue, placeholder])

  // debounced save
  useEffect(() => {
    if (!save) return
    if (!hydratedRef.current) return
    if (value === lastSavedRef.current) return

    if (timerRef.current) window.clearTimeout(timerRef.current)

    timerRef.current = window.setTimeout(async () => {
      const next = value.trim()
      if (!next || next === lastSavedRef.current) return

      setSaving(true)
      try {
        await save(next)
        lastSavedRef.current = next
      } finally {
        setSaving(false)
      }
    }, debounceMs)

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [value, save, debounceMs])

  const rootClass = [
    styles.input,
    className,
    saving ? (savingClassName ?? styles.saving) : null
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <input
      className={rootClass}
      value={value}
      onChange={e => setValue(e.target.value)}
      onBlur={() => setValue(v => v.trim() || placeholder)}
      style={{ width, maxWidth: `${maxWidthPx}px`, ...style }}
    />
  )
}

/**
 * Specialized NameInput wrapper: thread title
 */
type Thread = {
  id: string
  title: string
}

export const ThreadNameInput = () => {
  const params = useParams<{ slug: string }>()
  const threadId = useMemo(() => params?.slug ?? '', [params])

  const load = useMemo(() => {
    if (!threadId) return undefined
    return async () => {
      const res = await apiFetch<{ thread: Thread }>(`/thread/${threadId}`, { method: 'GET' })
      return res?.thread?.title ?? null
    }
  }, [threadId])

  const save = useMemo(() => {
    if (!threadId) return undefined
    return async (next: string) => {
      await apiFetch(`/thread/${threadId}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: next })
      })
    }
  }, [threadId])

  return <NameInput load={load} save={save} />
}

type Task = {
  id: string
  title: string
}

export const TaskNameInput = () => {
  const params = useParams<{ slug: string }>()
  const taskId = useMemo(() => params?.slug ?? '', [params])

  const load = useMemo(() => {
    if (!taskId) return undefined
    return async () => {
      const res = await apiFetch<{ task: Task }>(`/task/${taskId}`, { method: 'GET' })
      return res?.task?.title ?? null
    }
  }, [taskId])

  const save = useMemo(() => {
    if (!taskId) return undefined
    return async (next: string) => {
      const res = await apiFetch(`/task/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: next })
      })
    }
  }, [taskId])

  return <NameInput load={load} save={save} />
}

export default NameInput
