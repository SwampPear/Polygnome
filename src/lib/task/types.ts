export type Bounds = {
  x: number
  y: number
  w: number
  h: number
}

export type NodeType = 'input' | 'process' | 'output'

export interface Node {
  id: string
  type: NodeType
  bounds: Bounds
  title?: string
  data?: Record<string, unknown>
}


export interface Edge {
  a: Node
  b: Node
}

export type Viewport = {
  x: number
  y: number
  zoom: number
}