'use client'

import type React from 'react'

type TitleLayout = {
  x: number
  y: number
  fontSize: number
  hitWidth: number
  hitHeight: number
  inputY: number
  inputW: number
  inputX: number
}

type Props = {
  editing: boolean
  displayTitle: string
  draftTitle: string
  layout: TitleLayout
  onBeginEdit: (e: React.PointerEvent) => void
  onCommit: () => void
  onCancel: () => void
  onDraftChange: (value: string) => void
}

const NodeTitle = ({
  editing,
  displayTitle,
  draftTitle,
  layout,
  onBeginEdit,
  onCommit,
  onCancel,
  onDraftChange
}: Props) => {
  if (!editing) {
    return (
      <g transform={`translate(${layout.x}, ${layout.y})`} style={{ userSelect: 'none' }}>
        <rect
          x={-(layout.hitWidth / 2)}
          y={-(layout.hitHeight / 2)}
          width={layout.hitWidth}
          height={layout.hitHeight}
          fill='transparent'
          pointerEvents='all'
          style={{ cursor: 'text' }}
          onPointerDown={onBeginEdit}
        />

        <text
          x={0}
          y={0}
          textAnchor='middle'
          fontSize={layout.fontSize}
          fontWeight={600}
          fill='rgba(255,255,255,.86)'
          pointerEvents='none'
          style={{ userSelect: 'none' }}
        >
          {displayTitle}
        </text>
      </g>
    )
  }

  return (
    <foreignObject x={layout.inputX} y={layout.inputY} width={layout.inputW} height={24}>
      <input
        autoFocus
        value={draftTitle}
        onChange={(e) => onDraftChange(e.target.value)}
        onBlur={onCommit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onCommit()
          if (e.key === 'Escape') onCancel()
          e.stopPropagation()
        }}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          height: '22px',
          padding: '0 8px',
          background: 'transparent',
          border: 'none',
          color: 'rgba(255,255,255,.92)',
          outline: 'none',
          fontSize: '12px',
          fontWeight: 600,
          boxSizing: 'border-box'
        }}
        placeholder='Untitled'
        spellCheck={false}
      />
    </foreignObject>
  )
}

export default NodeTitle
