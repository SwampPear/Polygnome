'use client'

import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import styles from './Dropdown.module.css'

export type DropdownItem<T extends string = string> = {
  id: T
  label: string
  disabled?: boolean
  emphasis?: boolean
}

type Props<T extends string> = {
  trigger: React.ReactNode
  items: DropdownItem<T>[]
  onSelect: (id: T) => void

  ariaLabel?: string
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'right' | 'bottom' | 'left'
  sideOffset?: number
  modal?: boolean
  className?: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

const Dropdown = <T extends string>({
  trigger,
  items,
  onSelect,
  ariaLabel,
  align = 'start',
  side = 'bottom',
  sideOffset = 8,
  modal = false,
  className,
  open,
  onOpenChange
}: Props<T>) => {
  return (
    <DropdownMenu.Root modal={modal} open={open} onOpenChange={onOpenChange}>
      <DropdownMenu.Trigger asChild aria-label={ariaLabel}>
        {trigger}
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className={[styles.dropdown, className].filter(Boolean).join(' ')}
          align={align}
          side={side}
          sideOffset={sideOffset}
        >
          {items.map(item => (
            <DropdownMenu.Item
              key={item.id}
              className={[styles.item, item.emphasis ? styles.itemEmphasis : ''].filter(Boolean).join(' ')}
              disabled={item.disabled}
              onSelect={() => onSelect(item.id)}
            >
              {item.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

export default Dropdown
