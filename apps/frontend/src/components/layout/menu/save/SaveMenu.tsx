'use client'

import { useUIStore } from '@/store/ui.store'
import styles from './SaveMenu.module.css'

const SaveMenu = (props: { children?: React.ReactNode }) => {
  const open = useUIStore(s => s.sidebarOpen)

  return (
    <div className={open ? styles.wrapperShifted : styles.wrapper}>
      {props.children}
    </div>
  )
}

export default SaveMenu