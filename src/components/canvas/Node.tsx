import styles from './Canvas.module.css'

// Bounds of an object in canvas units.
export type Bounds = {
  x: number
  y: number
  w: number
  h: number
}

// Node on the object graph.
type NodeType = 'input' | 'process' | 'output'
export interface Node {
  id: string
  type: NodeType
  bounds: Bounds
}

// Edge on the object graph.
export interface Edge {
  a: Node
  b: Node
}

// Calculates transform of a node object.
const calcTransform = (rule: number, offset: number, pad: number, bounds: Bounds) => {
  let x = (bounds.x * rule) - offset - pad
  let y = (bounds.y * rule) - offset - pad
  return `translate(${x}, ${y})`
}

// Calculates width of a node object.
const calcWidth = (rule: number, pad: number, bounds: Bounds) => {
  let w = (bounds.w * rule) + (pad * 2)
  return w
}

// Calculates height of a node object.
const calcHeight = (rule: number, pad: number, bounds: Bounds) => {
  let h = (bounds.h * rule) + (pad * 2)
  return h
}

// Calculates path for side stripe on node object
const calcSideStripePath = (rule: number, pad: number, r: number, bounds: Bounds) => {
  const h = calcHeight(rule, pad, bounds)
  return `M 0 ${r} Q 0 0 ${r} 0 H ${r} V ${h} Q 0 ${h} 0 ${h - r} H 0 Z`
}

// Base node object for the node graph.
interface BaseNodeProps {
  key: string
  bounds: Bounds
  children?: React.ReactNode
  rule: number
  offset: number
  pad: number
  r: number
}

const BaseNode = (props: BaseNodeProps) => {
  return (
    <g key={props.key} transform={calcTransform(props.rule, props.offset, props.pad, props.bounds)}>
      <rect
        width={calcWidth(props.rule, props.pad, props.bounds)}
        height={calcHeight(props.rule, props.pad, props.bounds)}
        rx={props.r}
        ry={props.r}
        fill='rgba(30,30,30,.875)'
        className={styles.processBG}
      />
      <path
        d={calcSideStripePath(props.rule, props.pad, props.r, props.bounds)}
        fill='rgb(68, 68, 68)'
      />
      {props.children?? ''}
    </g>
  )
}

// SVG node element.
interface NodeElementProps {
  node: Node
}

const NodeElement = (props: NodeElementProps) => {
  const rule = 20
  const offset = 10
  const pad = 4
  const r = 4

  switch (props.node.type) {
  case ("input"):
    return (
      <BaseNode key={props.node.id} bounds={props.node.bounds} rule={rule} offset={offset} pad={pad} r={r}>
      </BaseNode>
    )
  }
}

export default NodeElement