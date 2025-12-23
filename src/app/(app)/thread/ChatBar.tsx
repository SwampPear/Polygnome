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

  const onKeyUp = useCallback(
    async (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key == 'Enter') {
        if (!e.shiftKey) {
          e.preventDefault()
          
          if (!hasText) return
  
          const value = text
          setText('')
      
          props.onSubmit?.(value)
        }
      }
    },
    [text, hasText, props]
  )

  const onSubmit = useCallback(
    async () => {
      if (!hasText) return
        
      setText('')
  
      props.onSubmit?.(text)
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
          onKeyUp={onKeyUp}
          onChange={(e) => setText(e.target.value)}
          disabled={props.disabled}
        ></textarea>
        <div className={styles.utilityWrapper}>
          <div style={{flex: 1}}/>
          <button 
            className={`${styles.enterButton} ${hasText ? styles.enterButtonActive : ''}`}
            onClick={onSubmit}
          >
            <PaperPlaneIcon className={`${styles.enterButtonIcon} ${hasText ? styles.enterButtonIconActive : ''}`}/>
          </button>
        </div>
      </Frosted>
    </div>
  )
}

export default ChatBar