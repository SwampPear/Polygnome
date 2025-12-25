'use client'

import { PlusIcon } from '@/components/icon/Icon'
import Frosted from '@/components/ui/Frosted'
import { useTaskEditorStore } from '@/store/taskEditor.store'
import styles from './Toolbar.module.css'

const RULE = 20 // must match TaskNode rule

const CreateNodeButton = () => {
  const addNode = useTaskEditorStore(s => s.addNode)
  const viewport = useTaskEditorStore(s => s.viewport)

  const onCreate = () => {
    // screen-space center
    const screenX = window.innerWidth / 2
    const screenY = window.innerHeight / 2

    // convert screen -> world (SVG px)
    const worldX = (screenX - viewport.x) / viewport.zoom
    const worldY = (screenY - viewport.y) / viewport.zoom

    // convert world -> grid units
    const gridX = Math.round(worldX / RULE)
    const gridY = Math.round(worldY / RULE)

    // node size in grid units
    const w = 3
    const h = 2

    addNode({
      type: 'input',
      bounds: {
        x: gridX - w / 2,
        y: gridY - h / 2,
        w,
        h
      }
    })
  }

  return (
    <button
      className={styles.button}
      onClick={onCreate}
      aria-label="Create node"
      title="Create node"
      type="button"
    >
      <PlusIcon className={styles.buttonIcon} />
    </button>
  )
}

const Toolbar = () => {
  return (
    <div className={styles.wrapper}>
      <Frosted>
        <div className={styles.container}>
          <CreateNodeButton />
        </div>
      </Frosted>
    </div>
  )
}

export default Toolbar
