'use client'

import { useAuth } from '@/components/auth/AuthProvider'; // adjust path if yours differs
import Link from 'next/link';
import styles from './Menu.module.css';

const Menu = () => {
  const { status, session, logout } = useAuth()

  if (status === 'loading') return null

  return (
    <div className={styles.wrapper}>
      {JSON.stringify(status)}
      {session?.user ? (
          <Link className={styles.button} href='/profile'>
          </Link>
        ) : (
          <Link className={styles.button} href='/login'>
            Log In
          </Link>
        )
      }
    </div>
  )
}

export default Menu