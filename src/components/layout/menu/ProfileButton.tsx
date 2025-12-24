'use client'

import { useAuth } from '@/components/auth/AuthProvider'
import { DownChevronIcon } from '@/components/icon/Icon'
import { apiFetch } from '@/lib/api/api'
import styles from './ProfileButton.module.css'

const ProfileButton = () => {
  const { logout } = useAuth()

  const onLogout = async () => {
    try {
      await apiFetch<null>('/auth/logout', { method: 'POST' })
    } catch {}

    logout()

    window.location.href = '/login'
  }

  return (
    <button className={styles.button} onClick={onLogout}>
      <div className={styles.avatar}></div>
      <DownChevronIcon className={styles.arrowIcon}/>
    </button>
  )
}

export default ProfileButton