import { useAuth } from '@/components/auth/AuthProvider';
import { DownChevronIcon } from '@/components/icon/Icon';
import { apiFetch } from '@/lib/api';
import { useState } from 'react';
import styles from './ProfileButton.module.css';

const ProfileButton = () => {
  const { logout } = useAuth()
  const [error, setError] = useState<string | null>(null)

  const onLogout = async () => {
    try {
      await apiFetch<null>('/auth/logout', { method: 'POST' })
    } catch (err: any) {
      setError(err?.message ?? 'Login failed')
      alert(error)
    }

    logout()

    //window.location.href = '/login'
  }

  return (
    <button className={styles.button} onClick={onLogout}>
      <div className={styles.avatar}>
        {error}
      </div>
      <DownChevronIcon className={styles.downIcon}/>
    </button>
  )
}

export default ProfileButton