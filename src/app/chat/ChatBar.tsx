'use client'
import Frosted from '@/components/Frosted'
import { PaperPlaneIcon } from '@/components/icon/Icon'
import { useMemo, useState } from 'react'
import styles from './ChatBar.module.css'

const ChatBar = (props: {
  onChat?: () => void
}) => {
  const [text, setText] = useState('')
  const hasText = useMemo(() => text.trim().length > 0, [text])
  
  return (
    <div className={styles.wrapper}>
      <Frosted>
        <textarea 
          className={styles.textarea} 
          spellCheck={false}
          placeholder="What's up?"
          value={text}
          onChange={(e) => setText(e.target.value)}
        ></textarea>
        <div className={styles.utilityWrapper}>
          <div style={{flex: 1}}/>
          <button 
            className={`${styles.enterButton} ${hasText ? styles.enterButtonActive : ''}`}
            onClick={() => {
              if (!hasText) return
              setText('')
            }}
          >
            <PaperPlaneIcon className={`${styles.enterButtonIcon} ${hasText ? styles.enterButtonIconActive : ''}`}/>
          </button>
        </div>
      </Frosted>
    </div>
  )
}

export default ChatBar