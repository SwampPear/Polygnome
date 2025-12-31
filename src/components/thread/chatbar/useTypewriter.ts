import { useEffect, useMemo, useState } from 'react'

type Range = [number, number]

type Options = {
  typingRange?: Range
  deletingRange?: Range
  pauseAfterType?: Range
  pauseAfterDelete?: Range
  disabled?: boolean
}

const defaultOptions: Required<Omit<Options, 'disabled'>> = {
  typingRange: [45, 70],
  deletingRange: [25, 45],
  pauseAfterType: [1200, 1800],
  pauseAfterDelete: [250, 500]
}

const randomBetween = ([min, max]: Range) => Math.floor(Math.random() * (max - min + 1)) + min

const usePrefersReducedMotion = () => {
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(query.matches)

    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  return reduced
}

export const useTypewriter = (phrases: string[], options?: Options) => {
  const disabled = options?.disabled ?? false
  const prefersReducedMotion = usePrefersReducedMotion()
  const config = useMemo(() => ({ ...defaultOptions, ...options }), [options])

  const [phraseIndex, setPhraseIndex] = useState(0)
  const [phase, setPhase] = useState<'typing' | 'deleting'>('typing')
  const [displayed, setDisplayed] = useState('')

  useEffect(() => {
    if (!phrases.length) {
      setDisplayed('')
      setPhraseIndex(0)
    } else if (phraseIndex >= phrases.length) {
      setPhraseIndex(0)
    }
  }, [phrases, phraseIndex])

  useEffect(() => {
    if (!phrases.length) return
    if (disabled || prefersReducedMotion) {
      setDisplayed(phrases[0] ?? '')
      return
    }

    let timeout: ReturnType<typeof setTimeout> | null = null
    const current = phrases[phraseIndex] ?? ''

    if (phase === 'typing') {
      if (displayed === current) {
        timeout = setTimeout(() => setPhase('deleting'), randomBetween(config.pauseAfterType))
      } else {
        const next = current.slice(0, displayed.length + 1)
        timeout = setTimeout(() => setDisplayed(next), randomBetween(config.typingRange))
      }
    } else {
      if (!displayed) {
        timeout = setTimeout(() => {
          setPhraseIndex(prev => (prev + 1) % phrases.length)
          setPhase('typing')
        }, randomBetween(config.pauseAfterDelete))
      } else {
        const next = current.slice(0, Math.max(displayed.length - 1, 0))
        timeout = setTimeout(() => setDisplayed(next), randomBetween(config.deletingRange))
      }
    }

    return () => {
      if (timeout) clearTimeout(timeout)
    }
  }, [displayed, phase, phraseIndex, phrases, prefersReducedMotion, config, disabled])

  useEffect(() => {
    if (!prefersReducedMotion && !disabled) return
    setDisplayed(phrases[0] ?? '')
  }, [phrases, prefersReducedMotion, disabled])

  return {
    text: displayed,
    showCursor: !prefersReducedMotion && !disabled && phrases.length > 0
  }
}
