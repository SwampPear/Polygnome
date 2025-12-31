'use client'

import Frosted from '@/components/ui/frosted/Frosted'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import styles from './Chatbar.module.css'
import Controls from './Controls'
import { useTypewriter } from './useTypewriter'

const MAX_TEXTAREA_PX = 180
const CTA_PHRASES = [
  "What's up?",
  'What are we building today?',
  'Drop a thought',
  'Ask me anything',
  'Want to brainstorm?'
]

const Chatbar = (props: {
  disabled?: boolean
  onSubmit?: (message: string) => void
  onTaskClick?: () => void
  showTypewriter?: boolean
}) => {
  const [text, setText] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const { text: ctaText, showCursor } = useTypewriter(CTA_PHRASES, {
    disabled: !props.showTypewriter
  })

  const hasText = useMemo(() => text.trim().length > 0, [text])
  const placeholder = props.showTypewriter ? '' : "What's up?"

  // Synchronizes chat height with number of lines.
  const syncHeight = useCallback(() => {
    const el = textareaRef.current
    if (!el) return

    el.style.height = '0px' // shrink first so deleting lines reduces height

    const next = Math.min(el.scrollHeight, MAX_TEXTAREA_PX)
    el.style.height = `${next}px`
    el.style.overflowY = el.scrollHeight > MAX_TEXTAREA_PX ? 'auto' : 'hidden'
  }, [])

  // Called on message send.
  const send = useCallback(() => {
    if (!hasText || props.disabled) return
    const value = text
    setText('')
    props.onSubmit?.(value)
  }, [hasText, props.disabled, props.onSubmit, text])

  // Handles commands.
  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key !== 'Enter') return
      if (e.shiftKey) return // newline

      e.preventDefault()

      send()
    },
    [send]
  )

  const onChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value)
  }, [])

  // sync height when text is updated.
  useEffect(() => {
    syncHeight()
  }, [text, syncHeight])

  return (
    <div className={styles.wrapper}>
      <Frosted>
        <div className={styles.inner}>
          <div className={styles.inputWrapper}>
            {props.showTypewriter && !hasText && (
              <div className={styles.typewriter} aria-hidden="true">
                <span>{ctaText}</span>
                {showCursor && <span className={styles.cursor}>|</span>}
              </div>
            )}
            <textarea
              ref={textareaRef}
              className={styles.textarea}
              spellCheck={false}
              placeholder={placeholder}
              value={text}
              onKeyDown={onKeyDown}
              onChange={onChange}
              disabled={props.disabled}
            />
          </div>
          <Controls hasText={hasText} onSendButton={send} onTaskButton={props.onTaskClick} />
        </div>
      </Frosted>
    </div>
  )
}

export default Chatbar
