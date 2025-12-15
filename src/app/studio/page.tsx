import Canvas from '@/components/canvas/Canvas'
import PageLayout from '../../components/PageLayout'
import SideMenu from './menu/SideMenu'
import styles from './page.module.css'

const Page = () => {
  return (
    <PageLayout>
      <div className={styles.wrapper}>
        <SideMenu/>
      </div>
      <Canvas/>
    </PageLayout>
  )
}

export default Page
