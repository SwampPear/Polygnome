import Link from 'next/link'
import styles from './Menu.module.css'

const Menu = () => {
  return (
    <div className={styles.wrapper}>
      <Link className={styles.button} href="/login">
        Log In
      </Link>
    </div>
  )
}

export default Menu