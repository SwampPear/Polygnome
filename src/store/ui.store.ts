import { create } from 'zustand'

// Global UI state.
type UIState = {
  sidebarOpen: boolean
  toggleSidebar: () => void
}

// Store for Ui state.
export const useUIStore = create<UIState>(set => ({
  sidebarOpen: false,
  toggleSidebar: () => set(s => ({ sidebarOpen: !s.sidebarOpen }))
}))