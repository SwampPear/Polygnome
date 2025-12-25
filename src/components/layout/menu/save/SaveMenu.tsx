'use client'

import { useUIStore } from '@/store/ui.store'
import NameInput from './NameInput'
import styles from './NameInput.module.css'

const SaveMenu = (props: { children: React.ReactNode }) => {
  const open = useUIStore(s => s.sidebarOpen)

  return (
    <div className={open ? styles.wrapperShifted : styles.wrapper}>
      <NameInput/>
    </div>
  )
}

export default SaveMenu