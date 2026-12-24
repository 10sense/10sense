import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useShellStore } from '../shellStore'

const KEY = '10sense.shell.appearance'
const stored = () => JSON.parse(localStorage.getItem(KEY)!)

describe('shellStore appearance', () => {
  it('has no tint at first', () => {
    const shell = useShellStore()
    expect(shell.tint).toBeNull()
    expect(shell.colors).toBeNull()
  })

  it('keeps the theme and the tint together, for the next visit', async () => {
    const shell = useShellStore()
    shell.dark = true
    shell.tint = 'violet'
    await nextTick()
    expect(stored()).toEqual({ theme: 'dark', tint: 'violet' })

    setActivePinia(createPinia())
    const next = useShellStore()
    expect(next.dark).toBe(true)
    expect(next.tint).toBe('violet')
  })

  it('keeps the tint when the theme changes, and the theme when the tint goes', async () => {
    const shell = useShellStore()
    shell.tint = 'gold'
    shell.dark = true
    expect(shell.tint).toBe('gold')
    shell.tint = null
    await nextTick()
    expect(shell.dark).toBe(true)
    expect(stored()).toEqual({ theme: 'dark', tint: null })
  })

  it('follows another tab', async () => {
    const shell = useShellStore()
    const newValue = JSON.stringify({ theme: 'dark', tint: 'pink' })
    localStorage.setItem(KEY, newValue)
    window.dispatchEvent(
      new StorageEvent('storage', { key: KEY, newValue, storageArea: localStorage })
    )
    await nextTick()
    expect(shell.tint).toBe('pink')
    expect(shell.dark).toBe(true)
  })

  it('takes over the theme from the key it was kept under before', async () => {
    localStorage.setItem('vueuse-color-scheme', 'dark')
    const shell = useShellStore()
    await nextTick()
    expect(shell.dark).toBe(true)
    expect(stored()).toEqual({ theme: 'dark', tint: null })
    expect(localStorage.getItem('vueuse-color-scheme')).toBeNull()
  })

  it('has no tint when it does not know the one that is kept', () => {
    localStorage.setItem(KEY, JSON.stringify({ theme: 'dark', tint: 'beige' }))
    const shell = useShellStore()
    expect(shell.tint).toBeNull()
    expect(shell.dark).toBe(true)
  })
})
