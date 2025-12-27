'use client'

import { apiFetch } from '@/lib/api/api'
import { useUIStore } from '@/store/ui.store'
import { useEffect, useMemo, useState } from 'react'
import Background from './Background'
import { ExpandingLink, NewTaskButton, NewThreadLink, ToggleMenuButton } from './Button'
import styles from './SideMenu.module.css'

type Thread = {
  id: string
  title: string
  createdAt: string
  updatedAt: string
}

type GetThreadsResponse = {
  threads: Thread[]
}

// Menus.
interface MenuProps {
  open?: boolean
}

const MenuClosed = (props: MenuProps) => {
  return (
    <div className={styles.wrapper}>
      <ToggleMenuButton/>
      <div className={`${styles.divider} ${props.open ? styles.dividerOpen : ''}`} />
      <NewThreadLink expanded={false}/>
      <NewTaskButton expanded={false}/>
      <div style={{ flex: 1 }} />
      <div className={styles.logoWrapper}>
        <img src='/assets/gradient.svg' alt='Polygnomic logo' className={styles.logo} />
      </div>
    </div>
  )
}

const MenuOpened = (props: MenuProps) => {
  const [init, setInit] = useState(false)

  const [threads, setThreads] = useState<Thread[]>([])
  const [threadsStatus, setThreadsStatus] = useState<'idle' | 'loading' | 'error'>('idle')

  useEffect(() => {
    if (props.open) setInit(true)
  }, [props.open])

  // load threads when menu opens (and refresh each open)
  useEffect(() => {
    if (!props.open) return

    const load = async () => {
      setThreadsStatus('loading')
      try {
        // NOTE: implement this endpoint server-side:
        // GET /api/v1/thread -> { threads: Thread[] }
        const res = await apiFetch<GetThreadsResponse>('/thread', { method: 'GET' })
        setThreads(Array.isArray(res.threads) ? res.threads : [])
        setThreadsStatus('idle')
      } catch {
        setThreadsStatus('error')
      }
    }

    load()
  }, [props.open])

  const cn = () => {
    if (!init) return ''
    return props.open ? styles.wrapperOverlayOnOpen : styles.wrapperOverlayOnClose
  }

  const threadButtons = useMemo(() => {
    const sorted = threads
      .slice()
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())

    return sorted
  }, [threads])

  return (
    <div className={`${styles.wrapperOverlay} ${cn()}`}>
      <ToggleMenuButton/>
      <div className={`${styles.divider} ${props.open ? styles.dividerOpen : ''}`} />
      <NewThreadLink expanded={true}/>
      <NewTaskButton expanded={true}/>

      <div className={styles.buttonHeader}>Threads</div>
      <div className={styles.listContainer}>
        {threadsStatus === 'loading' && (
          <div className={styles.buttonHeader} style={{ opacity: 0.7, fontSize: 12 }}>
            Loading…
          </div>
        )}

        {threadsStatus === 'error' && (
          <div className={styles.buttonHeader} style={{ opacity: 0.7, fontSize: 12 }}>
            Failed to load threads.
          </div>
        )}

        {threadsStatus === 'idle' && threadButtons.length === 0 && (
          <div className={styles.buttonHeader} style={{ opacity: 0.7, fontSize: 12 }}>
            No threads yet.
          </div>
        )}

        {threadButtons.map(t => (
          <ExpandingLink
            key={t.id}
            href={`/thread/${t.id}`}
            expanded
            text={t.title?.trim() ? t.title : 'Untitled'}
          />
        ))}
      </div>
      <div style={{ flex: 1 }} />
      <div className={styles.logoWrapper}>
        <img src='/assets/gradient.svg' alt='Polygnomic logo' className={styles.logo} />
      </div>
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