import Frosted from '../../../public/components/Frosted'
import Canvas from '../../../public/components/studio/Canvas'
import styles from './Menu.module.css'
import MenuIcon from './MenuIcon'

const Menu = () => {
  return (
    <div className={styles.wrapper}>
      <Frosted>
        <div className={styles.flexGrow}/>
        <MenuIcon/>
      </Frosted>
      <Canvas/>
    </div>
  )
}

export default Menu