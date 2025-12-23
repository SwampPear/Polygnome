'use client'

import Frosted from '@/components/Frosted'
import { ChatIcon, SideMenuIcon, TaskIcon } from '@/components/icon/Icon'
import { useUIStore } from '@/store/ui.store'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import styles from './Menu.module.css'

// Expanding background.
const Background = (props: { open: boolean }) => {
  return (
    <div className={`${styles.background} ${props.open ? styles.backgroundOpen : ''}`}>
      <Frosted/>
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
}

// Handles menu visibility.
const ToggleMenuButton = (props: ButtonProps) => {
  return (
    <button className={styles.button} onClick={props.onClick}>
      <SideMenuIcon className={styles.buttonIcon}/>
    </button>
  )
}

// Handles routing to new thread page.
const Button = (props: ButtonProps) => {
  if (props.onClick && props.href) throw new Error('onClick and href can\'t both be set.')

  if (props.expanded) {
    return (
      <Link className={styles.buttonExpanded} href={props.href as string}>
        {props.children}
        <span className={styles.buttonText}>{props.text}</span>
        <div style={{flex: 1}}/>
        <span className={styles.buttonCmd}>&#8984;{props.cmd}</span>
      </Link>
    )
  } else {
    return (
      <Link className={styles.button} href={props.href as string}>
        {props.children}
      </Link>
    )
  }
}

// Menus.
interface MenuProps {
  open?: boolean
  toggleMenuOnClick?: () => void
}

const MenuClosed = (props: MenuProps) => {
  return (
    <div className={styles.wrapper}>
      <ToggleMenuButton onClick={props.toggleMenuOnClick}/>
      <div className={`${styles.divider} ${props.open ? styles.dividerOpen : ''}`}/>
      <Button href="/thread/new">
        <ChatIcon className={styles.buttonIcon}/>
      </Button>
      <Button href="/task/new">
        <TaskIcon className={styles.buttonIcon}/>
      </Button>
      <div style={{flex: 1}}/>
      <div className={styles.logoWrapper}>
        <img src="/assets/gradient.svg" alt="Polygnomic logo" className={styles.logo} />
      </div>
    </div>
  )
}

const MenuOpened = (props: MenuProps) => {
  const [init, setInit] = useState<boolean>(false)

  useEffect(() => {
    if (props.open) {
      setInit(true)
    }
  }, [props])

  const cn = () => {
    if (init) {
      return props.open ? styles.wrapperOverlayOnOpen : styles.wrapperOverlayOnClose
    }
  }

  return (
    <div className={`${styles.wrapperOverlay} ${cn()}`}>
      <ToggleMenuButton onClick={props.toggleMenuOnClick}/>
      <div className={`${styles.divider} ${props.open ? styles.dividerOpen : ''}`}/>
      <Button href="/thread/new" expanded text="New Thread" cmd="K">
        <ChatIcon className={styles.buttonIcon}/>
      </Button>
      <Button href="/task/new" expanded  text="New Task" cmd="T">
        <TaskIcon className={styles.buttonIcon}/>
      </Button>
      <div style={{flex: 1}}/>
      <div className={styles.logoWrapper}>
        <img src="/assets/gradient.svg" alt="Polygnomic logo" className={styles.logo} />
      </div>
    </div>
  )
}

const Menu = () => {
  const open = useUIStore(s => s.sidebarOpen)
  const toggleSidebar = useUIStore(s => s.toggleSidebar)
  
  return (
    <>
      <Background open={open}/>
      <MenuClosed open={open} toggleMenuOnClick={toggleSidebar}/>
      <MenuOpened open={open} toggleMenuOnClick={toggleSidebar}/>
    </>
  )
}

export default Menu