'use client'

import { useAuth } from '@/components/auth/AuthProvider';
import Link from 'next/link';
import styles from './Menu.module.css';
import ProfileButton from './ProfileButton';

const LoginButton = () => {
  return (
    <Link className={styles.button} href='/login'>
      Log In
    </Link>
  )
}

const Menu = () => {
  const { session } = useAuth()

  return (
    <div className={styles.wrapper}>
      {session?.user ? <ProfileButton/> : <LoginButton/>}
    </div>
  )
}

export default Menu