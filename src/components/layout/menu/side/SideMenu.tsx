'use client'

import { apiFetch } from '@/lib/api/api'
import { Thread } from '@/lib/thread/types'
import { useThreadStore } from '@/store/thread.store'
import { useUIStore } from '@/store/ui.store'
import { useEffect, useMemo, useState } from 'react'
import Background from './Background'
import { ContextMenuLink, NewTaskButton, NewThreadLink, ToggleMenuButton } from './Button'
import { Divider, Header, Logo } from './Elements'
import styles from './SideMenu.module.css'

type Task = {
  id: string
  title: string
  createdAt: string
  updatedAt: string
}

type GetThreadsResponse = {
  threads: Thread[]
}

type GetTasksResponse = {
  tasks: Task[]
}

// Menu when not expanded.
const MenuClosed = (props: { open: boolean }) => {
  return (
    <div className={styles.wrapper}>
      <ToggleMenuButton />
      <Divider open={props.open} />
      <NewThreadLink expanded={false} />
      <NewTaskButton expanded={false} />
      <div style={{ flex: 1 }} />
      <Logo />
    </div>
  )
}

// Menu container for user's threads.
const ThreadsContainer = (props: { open: boolean }) => {
  const threadsMap = useThreadStore(s => s.threads)
  const threads = useMemo(() => Object.values(threadsMap), [threadsMap])
  const setThreads = useThreadStore(s => s.setThreads)
  const removeThread = useThreadStore(s => s.removeThread)
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')

  const threadButtons = useMemo(() => {
    return threads
      .slice()
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  }, [threads])

  useEffect(() => {
    if (!props.open) return

    const load = async () => {
      setStatus('loading')
      try {
        const res = await apiFetch<GetThreadsResponse>('/thread', { method: 'GET' })
        setThreads(Array.isArray(res.threads) ? res.threads : [])
        setStatus('idle')
      } catch {
        setStatus('error')
      }
    }

    load()
  }, [props.open])

  return (
    <div className={styles.listContainer}>
      {status === 'loading' && <Header>Loading...</Header>}
      {status === 'error' && <Header>Failed to load threads.</Header>}
      {status === 'idle' && threads.length === 0 && <Header>No threads yet.</Header>}

      {threadButtons.map(t => (
        <ContextMenuLink
          key={t.id}
          href={`/thread/${t.id}`}
          text={t.title?.trim() ? t.title : 'Untitled'}
          onDelete={async () => {
            await apiFetch(`/thread/${t.id}`, { method: 'DELETE' })
            // optimistic UI
            removeThread(t.id)
          }}
        />
      ))}
    </div>
  )
}

// Menu container for user's tasks.
const TasksContainer = (props: { open: boolean }) => {
  const [tasks, setTasks] = useState<Task[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')

  const taskButtons = useMemo(() => {
    return tasks
      .slice()
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  }, [tasks])

  useEffect(() => {
    if (!props.open) return

    const load = async () => {
      setStatus('loading')
      try {
        const res = await apiFetch<GetTasksResponse>('/task', { method: 'GET' })
        setTasks(Array.isArray(res.tasks) ? res.tasks : [])
        setStatus('idle')
      } catch {
        setStatus('error')
      }
    }

    load()
  }, [props.open])

  return (
    <div className={styles.listContainer}>
      {status === 'loading' && <Header>Loading...</Header>}
      {status === 'error' && <Header>Failed to load tasks.</Header>}
      {status === 'idle' && tasks.length === 0 && <Header>No tasks yet.</Header>}

      {taskButtons.map(t => (
        <ContextMenuLink
          key={t.id}
          href={`/task/${t.id}`}
          text={t.title?.trim() ? t.title : 'Untitled'}
          onDelete={async () => {
            await apiFetch(`/task/${t.id}`, { method: 'DELETE' })
            // optimistic UI
            setTasks(prev => prev.filter(x => x.id !== t.id))
          }}
        />
      ))}
    </div>
  )
}

// Menu when expanding. Has more content than closed menu.
const MenuOpened = (props: { open: boolean }) => {
  // for animation initializations
  const [init, setInit] = useState(false)

  // initialize animations on first open
  useEffect(() => {
    if (props.open) setInit(true)
  }, [props.open])

  const cn = () => {
    if (!init) return ''
    return props.open ? styles.wrapperOverlayOnOpen : styles.wrapperOverlayOnClose
  }

  return (
    <div className={`${styles.wrapperOverlay} ${cn()}`}>
      <ToggleMenuButton />
      <Divider open={props.open} />
      <NewThreadLink expanded={true} />
      <NewTaskButton expanded={true} />

      <Header>Threads</Header>
      <ThreadsContainer open={props.open} />

      <Header>Tasks</Header>
      <TasksContainer open={props.open} />

      <div style={{ flex: 1 }} />
      <Logo />
    </div>
  )
}

const SideMenu = () => {
  const open = useUIStore(s => s.sidebarOpen)

  return (
    <>
      <Background open={open} />
      <MenuClosed open={open} />
      <MenuOpened open={open} />
    </>
  )
}

export default SideMenu
