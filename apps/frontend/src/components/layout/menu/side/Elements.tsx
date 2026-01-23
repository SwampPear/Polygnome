'use client'

import Image from 'next/image'
import { ReactNode } from 'react'
import styles from './Elements.module.css'

export const Header = (props: { children: ReactNode }) => {
  return <div className={styles.header}>{props.children}</div>
}

export const Logo = () => {
  return (
    <div className={styles.logoWrapper}>
      <Image 
        src='/gradient.png'
        alt='logo'
        height={28} 
        width={28}/>
    </div>
  )
}

export const Divider = (props: { open?: boolean }) => {
  return <div className={props.open ? styles.dividerOpen : styles.divider} />
}