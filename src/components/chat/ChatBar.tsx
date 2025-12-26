'use client'
import { PaperPlaneIcon } from '@/components/icon/Icon'
import Frosted from '@/components/ui/frosted/Frosted'
import { useCallback, useMemo, useState } from 'react'
import styles from './ChatBar.module.css'

const SendButton = (props : { 
  onSend?: () => void
  hasText: boolean,
}) => {
  return (
    <button className={props.hasText ? styles.sendButtonActive : styles.sendButtonInactive} onClick={props.onSend}>
      <PaperPlaneIcon className={props.hasText ? styles.sendButtonIconActive : styles.sendButtonIconInactive}/>
    </button>
  )
}

const Controls = (props : { 
  onSend?: () => void
  hasText: boolean,
}) => {
  return (
    <div className={styles.controlsWrapper}>
      <div style={{flex: 1}}/>
      <SendButton hasText={props.hasText} onSend={props.onSend}/>
    </div>
  )
}

const ChatBox = (props : { 
  onKeyUp?: any
  onChange?: any
  text: string,
  disabled: boolean | undefined
}) => {
  return (
    <textarea 
      className={styles.textarea} 
      spellCheck={false}
      placeholder="What's up?"
      value={props.text}
      onKeyUp={props.onKeyUp}
      onChange={props.onChange}
      disabled={props.disabled}
    ></textarea>
  )
}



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
        <ChatBox
          onKeyUp={onKeyUp}
          onChange={(e: any) => setText(e.target.value)}
          text={text}
          disabled={props.disabled}
        />
        <Controls hasText={hasText} onSend={onSubmit}/>
      </Frosted>
    </div>
  )
}

export default ChatBar