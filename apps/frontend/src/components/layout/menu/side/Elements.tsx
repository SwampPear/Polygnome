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
        src='https://dcp8njs55e7tt.cloudfront.net/logos/badge/gradient.svg' 
        alt='Polygnomic logo'
        height={28} 
        width={28}/>
    </div>
  )
}

export const Divider = (props: { open?: boolean }) => {
  return <div className={props.open ? styles.dividerOpen : styles.divider} />
}