'use client'

import { ChatIcon, SideMenuIcon, TaskIcon } from '@/components/icon/Icon'
import { useUIStore } from '@/store/ui.store'
import Link from 'next/link'
import { ReactNode } from 'react'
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
    <ExpandingLink href='/thread/new' expanded={props.expanded}>
      <ChatIcon className={styles.icon} />
    </ExpandingLink>
  )
}

// Handles creation of a new task and redirect.
export const NewTaskButton = (props: { expanded: boolean }) => {
  return (
    <ExpandingButton onClick={() => {}} expanded={props.expanded}>
      <TaskIcon className={styles.icon} />
    </ExpandingButton>
  )
}