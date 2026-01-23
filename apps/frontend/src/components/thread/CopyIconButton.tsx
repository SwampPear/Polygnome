'use client'

import { CopyIcon } from '@/components/icon/Icon'
import { type MouseEvent, useCallback, useEffect, useState } from 'react'
import styles from './ChatBubble.module.css'

type CopyIconButtonProps = {
  getText: () => string
  isVisible: boolean
  visibleKey?: string
  ariaLabel?: string
  className?: string
}

const CopyIconButton = ({
  getText,
  isVisible,
  visibleKey,
  ariaLabel = 'Copy message',
  className
}: CopyIconButtonProps) => {
  const [copyVisible, setCopyVisible] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!isVisible) {
      setCopyVisible(false)
      return
    }
    setCopyVisible(false)
    const timer = window.setTimeout(() => setCopyVisible(true), 180)
    return () => window.clearTimeout(timer)
  }, [isVisible, visibleKey])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1200)
    return () => window.clearTimeout(timer)
  }, [copied])

  const handleCopy = useCallback(
    async (event: MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation()
      const text = getText()
      if (!text) return
      try {
        await navigator?.clipboard?.writeText(text)
        setCopied(true)
      } catch {
        setCopied(false)
      }
    },
    [getText]
  )

  if (!isVisible) return null

  return (
    <button
      type='button'
      className={[
        styles.copyButton,
        copyVisible ? styles.copyButtonVisible : '',
        copied ? styles.copyButtonCopied : '',
        className ?? ''
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={handleCopy}
      aria-label={ariaLabel}
    >
      <CopyIcon className={styles.copyIcon} />
    </button>
  )
}

export default CopyIconButton
