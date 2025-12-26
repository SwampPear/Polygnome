import { Bounds } from './types'

export const calcTransform = (rule: number, offset: number, pad: number, bounds: Bounds) => {
  const x = (bounds.x * rule) - pad
  const y = (bounds.y * rule) - offset - pad
  return `translate(${x}, ${y})`
}

export const calcWidth = (rule: number, pad: number, bounds: Bounds) => (bounds.w * rule) + (pad * 2)
export const calcHeight = (rule: number, pad: number, bounds: Bounds) => (bounds.h * rule) + (pad * 2)

export const calcSideStripePath = (rule: number, pad: number, r: number, bounds: Bounds) => {
  const h = calcHeight(rule, pad, bounds)
  return `M 0 ${r} Q 0 0 ${r} 0 H ${r} V ${h} Q 0 ${h} 0 ${h - r} H 0 Z`
}