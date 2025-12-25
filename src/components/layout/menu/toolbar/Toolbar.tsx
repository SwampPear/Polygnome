'use client'

import { PlusIcon } from '@/components/icon/Icon'
import Frosted from '@/components/ui/Frosted'
import { useTaskEditorStore } from '@/store/taskEditor.store'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import styles from './Toolbar.module.css'

const RULE = 20 // must match TaskNode rule

type NodeType = 'input' | 'output' | 'task' | 'note'

const NODE_TYPES: { type: NodeType, label: string }[] = [
  { type: 'input', label: 'Input' },
  { type: 'output', label: 'Output' },
  { type: 'task', label: 'Task' },
  { type: 'note', label: 'Note' }
]

const CreateNodeButton = () => {
  const addNode = useTaskEditorStore(s => s.addNode)
  const viewport = useTaskEditorStore(s => s.viewport)

  const createAtCenter = (type: NodeType) => {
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
    <DropdownMenu.Root modal={false}>
    <DropdownMenu.Trigger asChild>
      <button className={styles.button} type='button' aria-label='Create node' title='Create node'>
        <PlusIcon className={styles.buttonIcon} />
      </button>
    </DropdownMenu.Trigger>

    <DropdownMenu.Portal>
      <DropdownMenu.Content className={styles.dropdown} sideOffset={8} align='start'>
        {NODE_TYPES.map(n => (
          <DropdownMenu.Item
            key={n.type}
            className={styles.dropdownItem}
            onSelect={() => createAtCenter(n.type)}
          >
            {n.label}
          </DropdownMenu.Item>
        ))}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>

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
