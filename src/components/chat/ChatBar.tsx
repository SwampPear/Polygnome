'use client'

import { PaperPlaneIcon, TaskIcon } from '@/components/icon/Icon'
import Frosted from '@/components/ui/frosted/Frosted'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import styles from './ChatBar.module.css'

type ChatBarProps = {
  disabled?: boolean
  onSubmit?: (message: string) => void
  onTaskClick?: () => void
}

type ControlsProps = {
  hasText: boolean
  onSubmit?: () => void
  onTaskClick?: () => void
}

type IconButtonProps = {
  onClick?: () => void
  disabled?: boolean
  className?: string
  children: React.ReactNode
}

const IconButton = (props: IconButtonProps) => {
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

const Controls = (props: ControlsProps) => {
  return (
    <div className={styles.controlWrapper}>
      {/* TODO: implement context addition button
      <IconButton className={styles.button}>
        <PlusIcon className={styles.icon} />
      </IconButton>
      */}

      <IconButton className={styles.button} onClick={props.onTaskClick}>
        <TaskIcon className={styles.icon} />
      </IconButton>

      <div style={{ flex: 1 }} />

      <IconButton
        className={props.hasText ? styles.sendButtonActive : styles.sendButtonInactive}
        onClick={props.onSubmit}
        disabled={!props.hasText}
      >
        <PaperPlaneIcon className={props.hasText ? styles.sendIconActive : styles.sendIconInactive} />
      </IconButton>
    </div>
  )
}

const MAX_TEXTAREA_PX = 180

const ChatBar = (props: ChatBarProps) => {
  const [text, setText] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  const hasText = useMemo(() => text.trim().length > 0, [text])

  const syncHeight = useCallback(() => {
    const el = textareaRef.current
    if (!el) return

    // shrink first so deleting lines reduces height
    el.style.height = '0px'

    const next = Math.min(el.scrollHeight, MAX_TEXTAREA_PX)
    el.style.height = `${next}px`
    el.style.overflowY = el.scrollHeight > MAX_TEXTAREA_PX ? 'auto' : 'hidden'
  }, [])

  useEffect(() => {
    syncHeight()
  }, [text, syncHeight])

  const submit = useCallback(() => {
    if (!hasText || props.disabled) return
    const value = text
    setText('')
    props.onSubmit?.(value)
  }, [hasText, props.disabled, props.onSubmit, text])

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key !== 'Enter') return
      if (e.shiftKey) return // newline
      e.preventDefault()
      submit()
    },
    [submit]
  )

  const onChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value)
  }, [])

  return (
    <div className={styles.wrapper}>
      <Frosted>
        <div className={styles.inner}>
          <textarea
            ref={textareaRef}
            className={styles.textarea}
            spellCheck={false}
            placeholder="What's up?"
            value={text}
            onKeyDown={onKeyDown}
            onChange={onChange}
            disabled={props.disabled}
          />
          <Controls hasText={hasText} onSubmit={submit} onTaskClick={props.onTaskClick} />
        </div>
      </Frosted>
    </div>
  )
}

export default ChatBar
