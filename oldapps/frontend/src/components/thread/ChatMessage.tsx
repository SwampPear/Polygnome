'use client'

import { ReactNode } from 'react'
import styles from './ChatMessage.module.css'

type ChatMessageProps = {
  role: 'user' | 'assistant' | 'system' | 'routine' | 'task'
  meta?: ReactNode
  content?: ReactNode
  actions?: ReactNode
  children?: ReactNode
  muted?: boolean
  className?: string
  rowClassName?: string
}

const ChatMessage = ({ role, meta, content, actions, children, muted, className, rowClassName }: ChatMessageProps) => {
  const rowClasses = [styles.row, role === 'user' ? styles.rowUser : '', rowClassName ?? '']
    .filter(Boolean)
    .join(' ')
  const messageClasses = [
    styles.message,
    styles[`role_${role}`] ?? '',
    muted ? styles.muted : '',
    className ?? ''
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={rowClasses}>
      <div className={messageClasses}>
        {(meta || actions) && (
          <div className={styles.header}>
            {meta && <div className={styles.meta}>{meta}</div>}
            {actions && <div className={styles.actions}>{actions}</div>}
          </div>
        )}
        {content && <div className={styles.body}>{content}</div>}
        {children}
      </div>
    </div>
  )
}

export default ChatMessage
