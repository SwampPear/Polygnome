'use client'

import { PlusIcon } from '@/components/icon/Icon'
import Dropdown, { type DropdownItem } from '@/components/ui/dropdown/Dropdown'
import Frosted from '@/components/ui/frosted/Frosted'
import type { NodeType } from '@/lib/routine/types'
import { useRoutineEditorStore } from '@/store/routineEditor.store'
import styles from './Toolbar.module.css'

const RULE = 20 // must match RoutineNode rule

const NODE_TYPES: DropdownItem<NodeType>[] = [
  { id: 'input', label: 'Input' },
  { id: 'prompt', label: 'Prompt' },
  { id: 'output', label: 'Output' }
]

const CreateNodeButton = () => {
  const addNode = useRoutineEditorStore((s) => s.addNode)
  const viewport = useRoutineEditorStore((s) => s.viewport)
  const validation = useRoutineEditorStore((s) => s.validation)

  const missingInput = validation.errors.some((e) => e.id === 'missing_input')
  const missingOutput = validation.errors.some((e) => e.id === 'missing_output')

  const items = NODE_TYPES.map((item) => {
    if (item.id === 'input') return { ...item, emphasis: missingInput }
    if (item.id === 'output') return { ...item, emphasis: missingOutput }
    return item
  })

  const createAtCenter = (type: NodeType) => {
    // screen-space center
    const screenX = window.innerWidth / 2
    const screenY = window.innerHeight / 2

    // screen -> world (SVG px)
    const worldX = (screenX - viewport.x) / viewport.zoom
    const worldY = (screenY - viewport.y) / viewport.zoom

    // world -> grid
    const gridX = Math.round(worldX / RULE)
    const gridY = Math.round(worldY / RULE)

    // defaults (can diverge per type later)
    const w = 5
    const h = 3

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
    <Dropdown<NodeType>
      modal={false}
      ariaLabel='Create node'
      items={items}
      onSelect={createAtCenter}
      side='bottom'
      align='start'
      sideOffset={8}
      trigger={(
        <button
          className={styles.button}
          type='button'
          title='Create node'
        >
          <PlusIcon className={styles.buttonIcon} />
        </button>
      )}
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
