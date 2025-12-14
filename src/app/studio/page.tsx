import PageLayout from '../../../public/components/PageLayout'
import Menu from './Menu'
import styles from './page.module.css'

const Page = () => {
  return (
    <PageLayout>
      <div className={styles.wrapper}>
        <Menu/>
      </div>
    </PageLayout>
  )
}

export default Page
