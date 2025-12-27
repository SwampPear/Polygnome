export type Bounds = {
  x: number
  y: number
  w: number
  h: number
}

export type NodeType = 'input' | 'prompt' | 'output'

export interface Node {
  id: string
  type: NodeType
  bounds: Bounds
  title?: string
  data?: Record<string, unknown>
}

export type Edge = {
  id: string
  from: { nodeId: string, side: 'left' | 'right' }
  to: { nodeId: string, side: 'left' | 'right' }
}

export type Viewport = {
  x: number
  y: number
  zoom: number
}