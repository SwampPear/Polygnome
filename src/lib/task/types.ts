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

export type PortSide = 'left' | 'right'

export type Edge = {
  id: string
  from: { nodeId: string; port: PortSide }
  to: { nodeId: string; port: PortSide }
}

export type Viewport = {
  x: number
  y: number
  zoom: number
}