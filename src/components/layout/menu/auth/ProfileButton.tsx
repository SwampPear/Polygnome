'use client'

import { useAuth } from '@/components/auth/AuthProvider'
import { DownChevronIcon } from '@/components/icon/Icon'
import Dropdown from '@/components/ui/dropdown/Dropdown'
import { authApiFetch } from '@/lib/api/api'
import styles from './ProfileButton.module.css'

type MenuAction = 'logout'

const ProfileButton = () => {
  const { logout } = useAuth()

  const onLogout = async () => {
    try {
      await authApiFetch<null>('/logout', { method: 'POST' })
    } catch {}

    logout()
    window.location.href = 'http://auth.lvh.me:3001/login'
  }

  const onSelect = async (action: MenuAction) => {
    if (action === 'logout') await onLogout()
  }

  return (
    <Dropdown<MenuAction>
      modal={false}
      ariaLabel='Profile menu'
      align='end'
      sideOffset={8}
      items={[
        { id: 'logout', label: 'Log out' }
      ]}
      onSelect={onSelect}
      trigger={(
        <button className={styles.button} type='button'>
          <div className={styles.avatar}></div>
          <DownChevronIcon className={styles.arrowIcon} />
        </button>
      )}
    />
  )
}

export default ProfileButton
