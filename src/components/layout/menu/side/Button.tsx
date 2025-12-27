
import { ChatIcon, SideMenuIcon, TaskIcon } from '@/components/icon/Icon'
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
        <div style={{ flex: 1 }} />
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
        <div style={{ flex: 1 }} />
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

type CreateTaskResponse = {
  task: { id: string }
}

// Handles creation of a new task and redirect.
export const NewTaskButton = (props: { expanded: boolean }) => {
  const router = useRouter()
  const [creating, setCreating] = useState(false)

  const onCreate = useCallback( async () => {
    if (creating) return
    setCreating(true)

    try {
      const res = await apiFetch<CreateTaskResponse>('/task', {
        method: 'POST',
        body: JSON.stringify({ title: 'Untitled task' })
      })

      const id = res?.task?.id
      if (!id) throw new Error('missing task id')

      router.push(`/task/${id}`)
    } finally {
      setCreating(false)
    }
  }, [creating, router])

  return (
    <ExpandingButton onClick={onCreate} expanded={props.expanded} text="New Task" cmd="T">
      <TaskIcon className={styles.icon} />
    </ExpandingButton>
  )
}