'use client'

import { CloudCheckIcon } from '@ui/icon/Icon'
import styles from './SaveIndicator.module.css'

const SaveIndicator = () => {
  return (
    <div>
      <CloudCheckIcon className={styles.icon}/>
    </div>
  )
}

export default SaveIndicator