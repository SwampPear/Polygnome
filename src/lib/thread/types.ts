export type ThreadTitleMode = 'auto' | 'manual'

export type Thread = {
  id: string
  title: string
  titleMode?: ThreadTitleMode
  lastAutoTitleSeq?: number
  createdAt?: string
  updatedAt?: string
}
