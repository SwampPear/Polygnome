'use client'

import type React from 'react'

type Side = 'left' | 'right'

type Props = {
  nodeId: string
  portY: number
  portLeftX: number
  portRightX: number
  showLeftPort: boolean
  showRightPort: boolean
  onPointerDown: (side: Side) => (e: React.PointerEvent<SVGCircleElement>) => void
  onPointerCancel: (e: React.PointerEvent<SVGCircleElement>) => void
  portRadius: number
  portHitRadius: number
}

const NodePorts = ({
  nodeId,
  portY,
  portLeftX,
  portRightX,
  showLeftPort,
  showRightPort,
  onPointerDown,
  onPointerCancel,
  portRadius,
  portHitRadius
}: Props) => (
  <g style={{ cursor: 'crosshair' }}>
    {showLeftPort && (
      <>
        <circle
          data-port='1'
          data-nodeid={nodeId}
          data-side='left'
          cx={portLeftX}
          cy={portY}
          r={portHitRadius}
          fill='transparent'
          pointerEvents='all'
          onPointerDown={onPointerDown('left')}
          onPointerCancel={onPointerCancel}
        />
        <circle cx={portLeftX} cy={portY} r={portRadius} fill='rgba(255,255,255,.82)' opacity={0.9} pointerEvents='none' />
      </>
    )}

    {showRightPort && (
      <>
        <circle
          data-port='1'
          data-nodeid={nodeId}
          data-side='right'
          cx={portRightX}
          cy={portY}
          r={portHitRadius}
          fill='transparent'
          pointerEvents='all'
          onPointerDown={onPointerDown('right')}
          onPointerCancel={onPointerCancel}
        />
        <circle cx={portRightX} cy={portY} r={portRadius} fill='rgba(255,255,255,.82)' opacity={0.9} pointerEvents='none' />
      </>
    )}
  </g>
)

export default NodePorts
