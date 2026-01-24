'use client'

import Dropdown, { type DropdownItem } from '@/components/ui/dropdown/Dropdown'
import type { NodeMenuAction, useNodeInteractions } from '@/lib/routine/useNodeInteractions'
import { createPortal } from 'react-dom'

import styles from './RoutineNode.module.css'

type MenuState = ReturnType<typeof useNodeInteractions>['menu']

type Props = {
  menu: MenuState
  items: DropdownItem<NodeMenuAction>[]
}

const NodeContextMenu = ({ menu, items }: Props) => {
  if (!menu.mounted || !menu.menuPos) return null

  return createPortal(
    <Dropdown<NodeMenuAction>
      open={menu.menuOpen}
      onOpenChange={menu.onOpenChange}
      items={items}
      onSelect={menu.onMenuSelect}
      side='right'
      align='start'
      sideOffset={6}
      trigger={
        <button
          type='button'
          className={styles.contextTrigger}
          style={{
            position: 'fixed',
            left: menu.menuPos.x,
            top: menu.menuPos.y,
            width: 1,
            height: 1,
            opacity: 0,
            pointerEvents: 'none'
          }}
          tabIndex={-1}
        />
      }
    />,
    document.body
  )
}

export default NodeContextMenu
