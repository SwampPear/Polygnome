'use client'

import { useRoutineEditorStore } from '@/store/routineEditor.store'

type EditNode = (id: string, patch: Record<string, unknown>) => void

export const useRoutineEditorActions = () => {
  const editNode = useRoutineEditorStore((s) => (s as any).editNode as EditNode | undefined)
  const selectNode = useRoutineEditorStore((s) => s.selectNode)
  const startConnect = useRoutineEditorStore((s) => s.startConnect)
  const cancelConnect = useRoutineEditorStore((s) => s.cancelConnect)

  if (!editNode) throw new Error('useRoutineEditorStore is missing editNode(id, patch)')

  return { editNode, selectNode, startConnect, cancelConnect }
}
