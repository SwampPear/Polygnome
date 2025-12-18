import Frosted from '@/components/Frosted'
import styles from './ChatBar.module.css'

const ChatBar = () => {
  return (
    <div className={styles.wrapper}>
      <Frosted>
        <textarea 
          className={styles.textarea} 
          spellCheck={false}
          placeholder="What's up?"
        ></textarea>
      </Frosted>
    </div>
  )
}

export default ChatBar