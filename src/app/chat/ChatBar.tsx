'use client'
import Frosted from '@/components/Frosted'
import { PaperPlaneIcon } from '@/components/icon/Icon'
import { useCallback, useMemo, useState } from 'react'
import styles from './ChatBar.module.css'

const ChatBar = (props: {
  disabled?: boolean
  onSubmit?: (message: string) => void,
}) => {
  const [text, setText] = useState('')
  const hasText = useMemo(() => text.trim().length > 0, [text])

  const onClick = useCallback(
    async () => {
      if (!hasText) return
        
      setText('')
  
      if (props.onSubmit) {
        props.onSubmit(text)
      }
    },
    [text, hasText]
  )
  
  return (
    <div className={styles.wrapper}>
      <Frosted>
        <textarea 
          className={styles.textarea} 
          spellCheck={false}
          placeholder="What's up?"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={props.disabled}
        ></textarea>
        <div className={styles.utilityWrapper}>
          <div style={{flex: 1}}/>
          <button 
            className={`${styles.enterButton} ${hasText ? styles.enterButtonActive : ''}`}
            onClick={onClick}
          >
            <PaperPlaneIcon className={`${styles.enterButtonIcon} ${hasText ? styles.enterButtonIconActive : ''}`}/>
          </button>
        </div>
      </Frosted>
    </div>
  )
}

export default ChatBar