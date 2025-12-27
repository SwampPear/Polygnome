'use client'

import Frosted from '@/components/ui/frosted/Frosted'
import styles from './Background.module.css'

// Expanding background.
const Background = (props: { open: boolean }) => {
  return (
    <div className={props.open ? styles.wrapperOpen : styles.wrapper}>
      <Frosted />
    </div>
  )
}

export default Background
