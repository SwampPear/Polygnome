import Frosted from '../../../components/Frosted'
import styles from './menu.module.css'

const SideMenu = () => {
  return (
    <div className={styles.wrapper}>
      <Frosted>
        <div className={styles.flexGrow}/>
        <div className={styles.logoWrapper}>
      <img src="/assets/gradient.svg" alt="Polygnomic logo" className={styles.logo} />
    </div>
      </Frosted>
    </div>
  )
}

export default SideMenu