'use client'

import Frosted from '@/components/ui/frosted/Frosted'
import { PendingAssistant, ThreadEvent } from '@/lib/chat/types'
import styles from './ChatBubble.module.css'

export const Bubble = ({ e }: { e: ThreadEvent }) => {
  const isUser = e.role === 'user'

  return (
    <div className={isUser ? styles.wrapperUser : styles.wrapper}>
      {isUser ? (
        <div className={styles.content}>
          <Frosted>
            <div className={styles.innerContent}>
              {e.content}
            </div>
          </Frosted>
        </div>
      ) : (
        <div className={styles.content}>
          {e.content}
        </div>
      )}
    </div>
  )
}

export const PendingBubble = ({ p }: { p: PendingAssistant }) => {
  return (
    <div className={styles.wrapper}>
      <div className={styles.content}>
        {p.content || (p.status === 'streaming' ? '…' : '')}
      </div>
    </div>
  )
}
