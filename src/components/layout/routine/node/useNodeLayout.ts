'use client'

import { useMemo } from 'react'

import { calcHeight, calcSideStripePath, calcTransform, calcWidth } from '@/lib/routine/node'
import type { Node } from '@/lib/routine/types'

import { OFFSET, PAD, RADIUS, RULE, TITLE_GAP_PX } from './nodeLayout'

export const useNodeLayout = (node: Node) => {
  const transform = useMemo(() => calcTransform(RULE, OFFSET, PAD, node.bounds), [node.bounds])
  const wPx = useMemo(() => calcWidth(RULE, PAD, node.bounds), [node.bounds])
  const hPx = useMemo(() => calcHeight(RULE, PAD, node.bounds), [node.bounds])
  const stripePath = useMemo(() => calcSideStripePath(RULE, PAD, RADIUS, node.bounds), [node.bounds])

  const inputW = Math.max(80, wPx)
  const inputX = (wPx - inputW) / 2

  return {
    transform,
    wPx,
    hPx,
    stripePath,
    title: {
      x: wPx / 2,
      y: hPx + TITLE_GAP_PX + 12,
      fontSize: 12,
      hitWidth: Math.max(80, wPx),
      hitHeight: 20,
      inputY: hPx + TITLE_GAP_PX,
      inputW,
      inputX
    },
    ports: {
      y: hPx / 2,
      leftX: 0,
      rightX: wPx
    }
  }
}
