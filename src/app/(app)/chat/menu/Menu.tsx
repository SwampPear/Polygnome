'use client'

import { useAuth } from '@/components/auth/AuthProvider';
import Link from 'next/link';
import styles from './Menu.module.css';
import ProfileButton from './ProfileButton';

const Menu = () => {
  const { status, session } = useAuth()
  if (status === 'loading') return null

  return (
    <div className={styles.wrapper}>
      {session?.user ? (
          <ProfileButton/>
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