'use client'

import { useAuth } from '@/components/auth/AuthProvider'
import ProfileButton from '@/components/layout/menu/ProfileButton'
import Link from 'next/link'
import styles from './AuthMenu.module.css'

const AuthMenu = () => {
  const { session } = useAuth()

  return (
    <div className={styles.wrapper}>
      {session?.user ? (
        <ProfileButton/> 
      ) : ( 
        <Link className={styles.button} href='/login'>
          Log In
        </Link>
      )}
    </div>
  )
}

export default AuthMenu