export const makeDebounced = (ms: number, fn: () => void) => {
  let t: ReturnType<typeof setTimeout> | null = null
  return {
    schedule: () => {
      if (t) clearTimeout(t)
      t = setTimeout(fn, ms)
    },
    flush: () => {
      if (t) clearTimeout(t)
      t = null
      fn()
    },
    cancel: () => {
      if (t) clearTimeout(t)
      t = null
    }
  }
}