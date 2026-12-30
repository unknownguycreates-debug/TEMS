import { useSyncExternalStore } from 'react'

/** Also read by public/theme.js. */
const KEY = 'sb-portal-theme'
const root = document.documentElement
const listeners = new Set<() => void>()
const isDark = () => root.classList.contains('dark')

const show = (dark: boolean) => {
  root.classList.toggle('dark', dark)
  listeners.forEach((l) => l())
}

/** This browser remembers the choice, for whoever signs in on it. */
export function toggleTheme() {
  const dark = !isDark()
  show(dark)
  try {
    localStorage.setItem(KEY, dark ? 'dark' : 'light')
  } catch {
    // Private windows can refuse storage. The choice then lasts until a refresh.
  }
}

// Switched in another window of this browser.
window.addEventListener('storage', (e) => {
  if (e.key === KEY) show(e.newValue === 'dark')
})

export const useDark = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), isDark)
