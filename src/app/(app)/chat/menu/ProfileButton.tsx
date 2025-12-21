import Link from 'next/link'
import styles from './Menu.module.css'

const ProfileButton = () => {
  return (
    <Link className={styles.button} href="/login">
      Profile
    </Link>
  )
}

export default ProfileButton