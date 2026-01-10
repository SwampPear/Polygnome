'use client'

import { PaperPlaneIcon, TaskIcon } from '@/components/icon/Icon'
import styles from './Controls.module.css'

// Generic square button intended for icon
const IconButton = (props: {
  onClick?: () => void
  disabled?: boolean
  className?: string
  children: React.ReactNode
}) => {
  return (
    <button
      type="button"
      className={props.className}
      onClick={props.onClick}
      disabled={props.disabled}
    >
      {props.children}
    </button>
  )
}

// Button for adding new routine to thread interface.
const RoutineButton = (props: {
  onClick?: () => void
}) => {
  return (
    <button className={styles.button} onClick={props.onClick}>
      <TaskIcon className={styles.icon} />
    </button>
  )
}

// Button for submitting a message to thread interface.
const SendButton = (props: {
  hasText: boolean
  onClick?: () => void
}) => {
  return (
    <button
      className={props.hasText ? styles.sendButtonActive : styles.sendButtonInactive}
      onClick={props.onClick}
      disabled={!props.hasText}
    >
      <PaperPlaneIcon className={props.hasText ? styles.sendIconActive : styles.sendIconInactive} />
    </button>
  )
}

// Peripheral chatbar functions like sending a message or adding a routine.
const Controls = (props: {
  hasText: boolean
  onRoutineButton?: () => void
  onSendButton?: () => void
}) => {
  return (
    <div className={styles.wrapper}>
      <RoutineButton onClick={props.onRoutineButton} />
      <div style={{ flex: 1 }} />
      <SendButton hasText={props.hasText} onClick={props.onSendButton} />
    </div>
  )
}

export default Controls
