const stringify = (value: unknown) => {
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return ''
  }
}

export const extractDisplayText = (value: unknown): string => {
  if (value == null) return ''

  if (typeof value === 'string') return value

  if (Array.isArray(value)) {
    const strings = value
      .map(v => {
        if (typeof v === 'string') return v
        if (v && typeof v === 'object' && typeof (v as any).content === 'string') return (v as any).content
        return null
      })
      .filter((v): v is string => !!v)
    if (strings.length > 0) return strings.join('\n\n')
  }

  if (value && typeof value === 'object') {
    const content = typeof (value as any).content === 'string' ? (value as any).content : null
    if (content) return content
    const text = typeof (value as any).text === 'string' ? (value as any).text : null
    if (text) return text
  }

  return stringify(value)
}

export const extractDetailsPayload = (value: unknown): unknown => value
