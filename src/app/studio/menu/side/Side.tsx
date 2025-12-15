'use client'

import Frosted from '@/components/Frosted'
import { GraphIcon, SideMenuIcon } from '@/components/icon/Icon'
import { useState } from 'react'
import { Button, ButtonDivider } from './Button'
import styles from './Side.module.css'


const OpenMenuButton = () => {
  return (
    <Button>
      <SideMenuIcon className={styles.buttonIcon}/>
    </Button>
  )
}

const WorkflowButton = () => {
  return (
    <Button>
      <GraphIcon className={styles.buttonIcon}/>
    </Button>
  )
}

const SideMenu = () => {
  const [open, setOpen] = useState<boolean>(false)
  
  return (
    <div className={styles.wrapper}>
      <Frosted>
        <OpenMenuButton/>
        <ButtonDivider/>
        <WorkflowButton/>
        <div style={{flex: 1}}/>
        <div className={styles.logoWrapper}>
          <img src="/assets/gradient.svg" alt="Polygnomic logo" className={styles.logo} />
        </div>
      </Frosted>
    </div>
  )
}

export default SideMenu