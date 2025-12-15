import Canvas from '@/components/canvas/Canvas'
import PageLayout from '../../components/PageLayout'
import Menu from './menu/Menu'
import styles from './page.module.css'

const Page = () => {
  return (
    <PageLayout>
      <div className={styles.wrapper}>
        <Menu/>
      </div>
      <Canvas/>
    </PageLayout>
  )
}

export default Page
