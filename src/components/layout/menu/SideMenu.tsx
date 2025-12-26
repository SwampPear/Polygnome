'use client'

import { ChatIcon, SideMenuIcon, TaskIcon } from '@/components/icon/Icon'
import Frosted from '@/components/ui/frosted/Frosted'
import { apiFetch } from '@/lib/api/api'
import { useUIStore } from '@/store/ui.store'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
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

// Expanding background.
const Background = (props: { open: boolean }) => {
  return (
    <div className={`${styles.background} ${props.open ? styles.backgroundOpen : ''}`}>
      <Frosted />
    </div>
  )
}

// Menu buttons.
interface ButtonProps {
  expanded?: boolean
  onClick?: () => void
  href?: string
  text?: string
  cmd?: string
  children?: React.ReactNode
  className?: string
}

// Handles menu visibility.
const ToggleMenuButton = (props: ButtonProps) => {
  return (
    <button className={styles.button} onClick={props.onClick}>
      <SideMenuIcon className={styles.buttonIcon} />
    </button>
  )
}

// Handles routing to new thread page.
const Button = (props: ButtonProps) => {
  if (props.onClick && props.href) throw new Error('onClick and href can\'t both be set.')

  if (props.expanded) {
    return (
      <Link className={`${styles.buttonExpanded} ${props.className ?? ''}`} href={props.href as string}>
        {props.children}
        <span className={styles.buttonText}>{props.text}</span>
        <div style={{ flex: 1 }} />
        <span className={styles.buttonCmd}>{props.cmd ? `⌘${props.cmd}` : ''}</span>
      </Link>
    )
  }

  return (
    <Link className={`${styles.button} ${props.className ?? ''}`} href={props.href as string}>
      {props.children}
    </Link>
  )
}

// Menus.
interface MenuProps {
  open?: boolean
  toggleMenuOnClick?: () => void
}

const MenuClosed = (props: MenuProps) => {
  return (
    <div className={styles.wrapper}>
      <ToggleMenuButton onClick={props.toggleMenuOnClick} />
      <div className={`${styles.divider} ${props.open ? styles.dividerOpen : ''}`} />
      <Button href='/thread/new'>
        <ChatIcon className={styles.buttonIcon} />
      </Button>
      <Button href='/task/new'>
        <TaskIcon className={styles.buttonIcon} />
      </Button>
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
      <ToggleMenuButton onClick={props.toggleMenuOnClick} />
      <div className={`${styles.divider} ${props.open ? styles.dividerOpen : ''}`} />

      <Button href='/thread/new' expanded text='New Thread' cmd='K'>
        <ChatIcon className={styles.buttonIcon} />
      </Button>
      <Button href='/task/new' expanded text='New Task' cmd='T'>
        <TaskIcon className={styles.buttonIcon} />
      </Button>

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
          <Button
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
  const toggleSidebar = useUIStore(s => s.toggleSidebar)

  return (
    <>
      <Background open={open} />
      <MenuClosed open={open} toggleMenuOnClick={toggleSidebar} />
      <MenuOpened open={open} toggleMenuOnClick={toggleSidebar} />
    </>
  )
}

export default SideMenu