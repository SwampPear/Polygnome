'use client'

import { useTaskEditorStore } from '@/store/taskEditor.store'

type EditNode = (id: string, patch: Record<string, unknown>) => void

export const useTaskEditorActions = () => {
  const editNode = useTaskEditorStore((s) => (s as any).editNode as EditNode | undefined)
  const selectNode = useTaskEditorStore((s) => s.selectNode)
  const startConnect = useTaskEditorStore((s) => s.startConnect)
  const cancelConnect = useTaskEditorStore((s) => s.cancelConnect)

  if (!editNode) throw new Error('useTaskEditorStore is missing editNode(id, patch)')

  return { editNode, selectNode, startConnect, cancelConnect }
}
