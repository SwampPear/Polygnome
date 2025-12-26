'use client'

import { PlusIcon } from '@/components/icon/Icon'
import AppDropdown from '@/components/ui/dropdown/Dropdown'
import Frosted from '@/components/ui/frosted/Frosted'
import { useTaskEditorStore } from '@/store/taskEditor.store'
import styles from './Toolbar.module.css'

const RULE = 20 // must match TaskNode rule

type NodeType = 'input' | 'output' | 'task' | 'note'

const NODE_TYPES: { id: NodeType, label: string }[] = [
  { id: 'input', label: 'Input' },
  { id: 'output', label: 'Output' },
  { id: 'task', label: 'Task' },
  { id: 'note', label: 'Note' }
]

const CreateNodeButton = () => {
  const addNode = useTaskEditorStore(s => s.addNode)
  const viewport = useTaskEditorStore(s => s.viewport)

  const createAtCenter = (type: NodeType) => {
    const screenX = window.innerWidth / 2
    const screenY = window.innerHeight / 2

    const worldX = (screenX - viewport.x) / viewport.zoom
    const worldY = (screenY - viewport.y) / viewport.zoom

    const gridX = Math.round(worldX / RULE)
    const gridY = Math.round(worldY / RULE)

    const w = 3
    const h = 2

    addNode({
      type,
      bounds: {
        x: gridX - w / 2,
        y: gridY - h / 2,
        w,
        h
      }
    })
  }

  return (
    <AppDropdown<NodeType>
      modal={false}
      ariaLabel='Create node'
      trigger={(
        <button
          className={styles.button}
          type='button'
          title='Create node'
        >
          <PlusIcon className={styles.buttonIcon} />
        </button>
      )}
      items={NODE_TYPES}
      onSelect={createAtCenter}
    />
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
