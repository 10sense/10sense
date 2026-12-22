import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { bus } from '@/lib/bus'
import PluginMissingOverlay from '../PluginMissingOverlay.vue'

enableAutoUnmount(afterEach)

const mountOverlay = () => mount(PluginMissingOverlay, { attachTo: document.body })
const dialog = () => document.querySelector('[role="dialog"]')

describe('PluginMissingOverlay', () => {
  it('stays closed until a plugin endpoint answers 404', async () => {
    mountOverlay()
    await flushPromises()
    expect(dialog()).toBeNull()

    bus.emit('plugin:missing')
    await flushPromises()
    expect(dialog()?.textContent).toContain('os-10sense plugin needed')
    expect(dialog()?.textContent).toContain('pkg install -f os-10sense')
    expect(dialog()?.querySelector('a')?.getAttribute('href')).toBe(
      'https://10sense.github.io/pkg/'
    )
  })

  it('reloads the page on request', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    mountOverlay()
    bus.emit('plugin:missing')
    await flushPromises()

    const button = [...document.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Reload'
    )
    button!.click()
    expect(reload).toHaveBeenCalledOnce()
    vi.unstubAllGlobals()
  })

  it('stops listening once unmounted', async () => {
    const wrapper = mountOverlay()
    wrapper.unmount()
    bus.emit('plugin:missing')
    await flushPromises()
    expect(dialog()).toBeNull()
  })
})
