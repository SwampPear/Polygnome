'use client'

import { useTaskEditorStore } from '@/store/taskEditor.store'
import styles from './TaskInterface.module.css'
import NodeElement from './TaskNode'

const TaskInterface = () => {
  const nodes = useTaskEditorStore(s => s.nodes)
  const viewport = useTaskEditorStore(s => s.viewport)

  return (
    <div className={styles.wrapper}>
      <svg className={styles.svg} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="10" cy="10" r="1.25" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dots)" />
        <g transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}>
          {nodes.map(node => <NodeElement key={node.id} node={node}/>)}
        </g>
      </svg>
    </div>
  )
}


export default TaskInterface