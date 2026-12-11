import { useSyncExternalStore } from 'react'

// The themes and looks the picker offers. Each id has a CSS file in src/styles/themes or /looks.
export const themes = [
  { id: 'oled', name: 'OLED black' },
  { id: 'graphite', name: 'Graphite' },
  { id: 'midnight', name: 'Midnight' },
  { id: 'warm', name: 'Warm stone' },
  { id: 'rosepine', name: 'Rosé Pine' },
  { id: 'mocha', name: 'Catppuccin Mocha' },
  { id: 'tokyo', name: 'Tokyo Night' },
] as const

export const looks = [
  { id: 'soft', name: 'Soft' },
  { id: 'system24', name: 'system24' },
] as const

export type ThemeId = (typeof themes)[number]['id']
export type LookId = (typeof looks)[number]['id']
export type Appearance = { theme: ThemeId; look: LookId }

const defaults: Appearance = { theme: 'oled', look: 'soft' }
const storageKeys = { theme: 'appearance.theme', look: 'appearance.look' } as const

// Stored per device (localStorage). index.html applies it before the first paint; this module
// validates it, keeps it, and switches it.
const root = document.documentElement
const listeners = new Set<() => void>()
let current = read()

function read(): Appearance {
  const theme = themes.find((t) => t.id === root.dataset.theme)?.id ?? defaults.theme
  const look = looks.find((l) => l.id === root.dataset.look)?.id ?? defaults.look
  return { theme, look }
}

function apply(appearance: Appearance) {
  root.dataset.theme = appearance.theme
  root.dataset.look = appearance.look
  // The phone browser's own bar takes the color of our top bar
  const bar = getComputedStyle(root).getPropertyValue('--color-bar').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bar)
}

export function setAppearance(change: Partial<Appearance>) {
  current = { ...current, ...change }
  apply(current)
  try {
    localStorage.setItem(storageKeys.theme, current.theme)
    localStorage.setItem(storageKeys.look, current.look)
  } catch {
    // Private mode or storage full: the choice still applies until the page is closed
  }
  listeners.forEach((listener) => listener())
}

// Called once at startup: corrects unknown stored values and syncs the browser bar color
export function initAppearance() {
  apply(current)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useAppearance(): Appearance {
  return useSyncExternalStore(subscribe, () => current)
}
