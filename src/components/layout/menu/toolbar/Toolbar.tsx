'use client'

import { PlusIcon } from '@/components/icon/Icon'
import Frosted from '@/components/ui/Frosted'
import styles from './Toolbar.module.css'

const CreateNodeButton = () => {
  return (
    <button className={styles.button}>
      <PlusIcon className={styles.buttonIcon}/>
    </button>
  )
}

const Toolbar = () => {
  return (
      <div className={styles.wrapper}>
        <Frosted>
          <div className={styles.container}>
            <CreateNodeButton/>
          </div>
        </Frosted>
      </div>
  )
}

export default Toolbar