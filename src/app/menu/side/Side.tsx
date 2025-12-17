'use client'
import Frosted from '@/components/Frosted'
import { ChatIcon, SideMenuIcon, TaskIcon } from '@/components/icon/Icon'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import styles from './Side.module.css'

// Expanding background.
const Background = (props: { open: boolean }) => {
  return (
    <div className={`${styles.background} ${props.open ? styles.backgroundOpen : ''}`}>
      <Frosted/>
    </div>
  )
}

// Menu buttons.
interface MenuButtonProps {
  onClick?: () => void
}

const ToggleMenuButton = (props: MenuButtonProps) => {
  return (
    <button className={styles.button} onClick={props.onClick}>
      <SideMenuIcon className={styles.buttonIcon}/>
    </button>
  )
}

const ChatButton = () => {
  return (
    <Link className={styles.button} href="/chat/new">
      <ChatIcon className={styles.buttonIcon}/>
    </Link>
  )
}

const TaskButton = () => {
  return (
    <Link className={styles.button} href="/task/new">
      <TaskIcon className={styles.buttonIcon}/>
    </Link>
  )
}

const ChatButtonExpanded = () => {
  return (
    <Link className={styles.buttonExpanded} href="/chat/new">
      <ChatIcon className={styles.buttonIcon}/>
      <span className={styles.buttonText}>New Chat</span>
      <div style={{flex: 1}}/>
      <span className={styles.buttonCmd}>&#8984;K</span>
    </Link>
  )
}

const TaskButtonExpanded = () => {
  return (
    <Link className={styles.buttonExpanded} href="/task/new">
      <TaskIcon className={styles.buttonIcon}/>
      <span className={styles.buttonText}>New Task</span>
      <div style={{flex: 1}}/>
      <span className={styles.buttonCmd}>&#8984;T</span>
    </Link>
  )
}

// Menus.
interface MenuProps {
  open?: boolean
  toggleMenuOnClick?: () => void
}

const MenuClosed = (props: MenuProps) => {
  const [init, setInit] = useState<boolean>(false)

  useEffect(() => {
    if (props.open) {
      setInit(true)
    }
  }, [props])



  return (
    <div className={styles.wrapper}>
      <ToggleMenuButton onClick={props.toggleMenuOnClick}/>
      <div className={`${styles.divider} ${props.open ? styles.dividerOpen : ''}`}/>
      <ChatButton/>
      <TaskButton/>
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
      <ChatButtonExpanded/>
      <TaskButtonExpanded/>
      <div style={{flex: 1}}/>
      <div className={styles.logoWrapper}>
        <img src="/assets/gradient.svg" alt="Polygnomic logo" className={styles.logo} />
      </div>
    </div>
  )
}

const SideMenu = () => {
  const [open, setOpen] = useState<boolean>(false)

  const toggleMenuOnClick = () => {
    setOpen(!open)
  }
  
  return (
    <>
      <Background open={open}/>
      <MenuClosed open={open} toggleMenuOnClick={toggleMenuOnClick}/>
      <MenuOpened open={open} toggleMenuOnClick={toggleMenuOnClick}/>
    </>
  )
}

export default SideMenu