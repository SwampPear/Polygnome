'use client'

import { useUIStore } from '@/store/ui.store'
import { useMemo, useState } from 'react'
import styles from './NameInput.module.css'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

const NameInput = () => {
  const open = useUIStore(s => s.sidebarOpen)
  const [value, setValue] = useState('Untitled')

  const minCh = 7
  const maxCh = 32

  const width = useMemo(() => {
    const ch = clamp(value.length + 1, minCh, maxCh)
    return `${ch}ch`
  }, [value])

  return (
    <input
      className={`${styles.input} ${open ? styles.inputShifted : ''}`}
      value={value}
      onChange={e => setValue(e.target.value)}
      style={{ width, maxWidth: '160px' }}
    />
  )
}

export default NameInput