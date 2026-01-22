'use client'

import { useAuth } from '@/components/auth/AuthProvider'
import { ChatIcon, SideMenuIcon, TaskIcon } from '@/components/icon/Icon'
import Dropdown, { DropdownItem } from '@/components/ui/dropdown/Dropdown'
import { apiFetch } from '@/lib/api/api'
import { useUIStore } from '@/store/ui.store'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ReactNode, useCallback, useState } from 'react'
import styles from './Button.module.css'

// Link that dynamically expands with the menu.
export const ExpandingLink = (props: {
  href:       string,
  expanded:   boolean,
  children?:  ReactNode,
  text?:      string,
  cmd?:       string,
  className?: string
}) => {

  if (props.expanded) {
    return (
      <Link className={`${styles.buttonExpanded} ${props.className ?? ''}`} href={props.href as string}>
        {props.children}
        <span className={styles.text}>{props.text}</span>
        <span className={styles.cmd}>{props.cmd ? `⌘${props.cmd}` : ''}</span>
      </Link>
    )
  }

  return (
    <Link className={`${styles.button} ${props.className ?? ''}`} href={props.href as string}>
      {props.children}
    </Link>
  )
}

// Button that dynamically expands with the menu.
export const ExpandingButton = (props: {
  onClick:    () => void,
  expanded:   boolean,
  children?:  ReactNode,
  text?:      string,
  cmd?:       string,
  className?: string
}) => {

  if (props.expanded) {
    return (
      <button className={`${styles.buttonExpanded} ${props.className ?? ''}`} onClick={props.onClick}>
        {props.children}
        <span className={styles.text}>{props.text}</span>
        <span className={styles.cmd}>{props.cmd ? `⌘${props.cmd}` : ''}</span>
      </button>
    )
  }

  return (
    <button className={`${styles.button} ${props.className ?? ''}`} onClick={props.onClick}>
      {props.children}
    </button>
  )
}

// Handles menu visibility.
export const ToggleMenuButton = () => {
  const toggleSidebar = useUIStore(s => s.toggleSidebar)

  return (
    <button className={styles.button} onClick={toggleSidebar}>
      <SideMenuIcon className={styles.icon} />
    </button>
  )
}

// Handles redirect to new thread.
export const NewThreadLink = (props: { expanded: boolean }) => {
  return (
    <ExpandingLink href="/thread/new" expanded={props.expanded} text="New Thread" cmd="K">
      <ChatIcon className={styles.icon} />
    </ExpandingLink>
  )
}

type CreateRoutineResponse = {
  routine: { id: string }
}

// Handles creation of a new routine and redirect.
export const NewRoutineButton = (props: { expanded: boolean }) => {
  const { status } = useAuth()
  const router = useRouter()
  const [creating, setCreating] = useState(false)

  const onCreate = useCallback( async () => {
    if (creating) return

    // Guests cannot create routines; send them to login instead of hitting the API.
    if (status !== 'authed') {
      router.push('/auth/login')
      return
    }

    setCreating(true)

    try {
      const res = await apiFetch<CreateRoutineResponse>('/routine', {
        method: 'POST',
        body: JSON.stringify({ title: 'Untitled routine' })
      })

      const id =
        res?.routine?.id ??
        (res as any)?.routine?.ID ??
        (res as any)?.routineId ??
        (res as any)?.id ??
        (res as any)?.task?.id
      if (!id) {
        const message = (res as any)?.message ?? 'Failed to create routine'
        throw new Error(message)
      }

      router.push(`/routine/${id}`)
    } catch (err: any) {
      // surface a friendlier error instead of an unhandled throw
      alert(err?.message ?? 'Failed to create routine')
    } finally {
      setCreating(false)
    }
  }, [creating, router, status])

  return (
    <ExpandingButton onClick={onCreate} expanded={props.expanded} text="New Routine" cmd="R">
      <TaskIcon className={styles.icon} />
    </ExpandingButton>
  )
}

type ContextAction = 'delete'

const CONTEXT_ITEMS: DropdownItem<ContextAction>[] = [
  { id: 'delete', label: 'Delete' }
]

export const ContextMenuLink = (props: {
  href: string
  text: string
  onDelete: () => Promise<void> | void
}) => {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ x: number, y: number } | null>(null)

  const onContextMenu = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setPos({ x: e.clientX, y: e.clientY })
    setOpen(true)
  }

  const onOpenChange = (v: boolean) => {
    setOpen(v)
    if (!v) setPos(null)
  }

  const onSelect = async (id: ContextAction) => {
    setOpen(false)
    setPos(null)
    if (id === 'delete') await props.onDelete()
  }

  return (
    <div onContextMenu={onContextMenu} style={{ position: 'relative' }}>
      <ExpandingLink href={props.href} expanded text={props.text} />

      {/* anchor at mouse position so Radix can position the menu */}
      {pos && (
        <div
          style={{
            position: 'fixed',
            left: pos.x,
            top: pos.y,
            width: 0,
            height: 0,
            zIndex: 9999
          }}
        >
          <Dropdown
            trigger={<span style={{ display: 'inline-block', width: 1, height: 1 }} />}
            items={CONTEXT_ITEMS}
            onSelect={onSelect}
            open={open}
            onOpenChange={onOpenChange}
            align='start'
            side='right'
            sideOffset={8}
            modal={false}
          />
        </div>
      )}
    </div>
  )
}
