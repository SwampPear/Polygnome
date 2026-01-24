'use client'

import type { Bounds, Node } from '@/lib/routine/types'
import { useRoutineEditorStore } from '@/store/routineEditor.store'
import { useCallback, useEffect, useState } from 'react'

type PointerState = {
  pointerId: number
  sx: number
  sy: number
  startBounds: Bounds
}

type ContextPos = {
  x: number
  y: number
}

export type NodeMenuAction = 'duplicate' | 'delete'

type UseNodeInteractionsOpts = {
  editingTitle?: boolean
  onDuplicate?: (node: Node) => void
}

export const useNodeInteractions = (node: Node, opts: UseNodeInteractionsOpts = {}) => {
  const { editingTitle = false, onDuplicate } = opts

  const viewport = useRoutineEditorStore((s) => s.viewport)
  const moveNode = useRoutineEditorStore((s) => s.moveNode)
  const resizeNode = useRoutineEditorStore((s) => s.resizeNode)

  const selectedNodeId = useRoutineEditorStore((s) => s.selectedNodeId)
  const selectNode = useRoutineEditorStore((s) => s.selectNode)
  const clearSelection = useRoutineEditorStore((s) => s.clearSelection)

  const deleteNode = useRoutineEditorStore(
    (s) => (s as any).deleteNode as ((id: string) => void) | undefined
  )

  const isSelected = selectedNodeId === node.id

  const [drag, setDrag] = useState<PointerState | null>(null)
  const [resize, setResize] = useState<PointerState | null>(null)

  const [menuOpen, setMenuOpen] = useState(false)
  const [menuPos, setMenuPos] = useState<ContextPos | null>(null)

  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const closeMenu = useCallback(() => {
    setMenuOpen(false)
    setMenuPos(null)
  }, [])

  const onPointerDownMove = useCallback((e: React.PointerEvent<SVGGElement>) => {
    if (editingTitle) return
    e.stopPropagation()
    if (e.button !== 0) return

    closeMenu()
    selectNode(node.id)

    e.currentTarget.setPointerCapture(e.pointerId)

    setDrag({
      pointerId: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      startBounds: node.bounds
    })
  }, [editingTitle, closeMenu, selectNode, node])

  const onPointerDownResize = useCallback((e: React.PointerEvent<SVGRectElement>) => {
    if (editingTitle) return
    e.stopPropagation()
    if (e.button !== 0) return

    closeMenu()
    selectNode(node.id)

    e.currentTarget.setPointerCapture(e.pointerId)

    setResize({
      pointerId: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      startBounds: node.bounds
    })
  }, [editingTitle, closeMenu, selectNode, node])

  const onPointerMove = useCallback((e: React.PointerEvent<SVGGElement>) => {
    if (editingTitle) return

    if (drag) {
      if (e.pointerId !== drag.pointerId) return
      e.stopPropagation()

      const dxScreen = e.clientX - drag.sx
      const dyScreen = e.clientY - drag.sy

      const dxWorldPx = dxScreen / viewport.zoom
      const dyWorldPx = dyScreen / viewport.zoom

      const RULE = 20
      const dxGrid = Math.round(dxWorldPx / RULE)
      const dyGrid = Math.round(dyWorldPx / RULE)

      const nextX = drag.startBounds.x + dxGrid
      const nextY = drag.startBounds.y + dyGrid

      moveNode(node.id, nextX - node.bounds.x, nextY - node.bounds.y)
      return
    }

    if (resize) {
      if (e.pointerId !== resize.pointerId) return
      e.stopPropagation()

      const dxScreen = e.clientX - resize.sx
      const dyScreen = e.clientY - resize.sy

      const dxWorldPx = dxScreen / viewport.zoom
      const dyWorldPx = dyScreen / viewport.zoom

      const RULE = 20
      const dwGrid = Math.round(dxWorldPx / RULE)
      const dhGrid = Math.round(dyWorldPx / RULE)

      const nextW = resize.startBounds.w + dwGrid
      const nextH = resize.startBounds.h + dhGrid

      resizeNode(node.id, nextW - node.bounds.w, nextH - node.bounds.h)
    }
  }, [editingTitle, drag, resize, viewport.zoom, moveNode, resizeNode, node])

  const endPointer = useCallback((e: React.PointerEvent<SVGGElement>) => {
    if (drag && e.pointerId === drag.pointerId) {
      e.stopPropagation()
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {}
      setDrag(null)
    }

    if (resize && e.pointerId === resize.pointerId) {
      e.stopPropagation()
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {}
      setResize(null)
    }
  }, [drag, resize])

  const onContextMenu = useCallback((e: React.MouseEvent<SVGGElement>) => {
    if (editingTitle) return
    e.preventDefault()
    e.stopPropagation()

    selectNode(node.id)
    setMenuPos({ x: e.clientX, y: e.clientY })
    setMenuOpen(true)
  }, [editingTitle, selectNode, node.id])

  const onMenuSelect = useCallback((id: NodeMenuAction) => {
    if (id === 'delete') {
      closeMenu()

      if (!deleteNode) throw new Error('useRoutineEditorStore is missing deleteNode(id: string)')

      deleteNode(node.id)
      if (selectedNodeId === node.id) clearSelection()
      return
    }

    if (id === 'duplicate') {
      closeMenu()
      onDuplicate?.(node)
    }
  }, [closeMenu, deleteNode, node, selectedNodeId, clearSelection, onDuplicate])

  const onOpenChange = useCallback((open: boolean) => {
    setMenuOpen(open)
    if (!open) setMenuPos(null)
  }, [])

  return {
    isSelected,

    dragging: !!drag,
    resizing: !!resize,

    handlers: {
      onPointerDownMove,
      onPointerMove,
      onPointerUp: endPointer,
      onPointerCancel: endPointer,
      onPointerDownResize,
      onContextMenu
    },

    menu: {
      mounted,
      menuOpen,
      menuPos,
      onOpenChange,
      onMenuSelect,
      closeMenu
    }
  }
}
