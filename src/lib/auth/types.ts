// Frontend view for user credentials.
export type SessionUser = {
  id: string
  email: string
  name?: string
}

// Authentication session. TODO: extend with more funcitonality
export type Session = {
  user: SessionUser
}
