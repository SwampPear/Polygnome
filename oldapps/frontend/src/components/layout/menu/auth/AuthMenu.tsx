'use client'

import { useAuth } from '@/components/auth/AuthProvider'
import Link from 'next/link'
import styles from './AuthMenu.module.css'
import ProfileButton from './ProfileButton'

const AuthMenu = (props: { absolute: boolean }) => {
  const { session } = useAuth()

  return (
    <div className={props.absolute ? styles.wrapperAbsolute : styles.wrapper}>
      {session?.user ? (
        <ProfileButton/> 
      ) : ( 
        <Link className={styles.button} href='http://auth.lvh.me:3001/login'>
          Log In
        </Link>
      )}
    </div>
  )
}

export default AuthMenu