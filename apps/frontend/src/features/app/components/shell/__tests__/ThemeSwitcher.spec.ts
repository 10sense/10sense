import { afterEach, describe, expect, it } from 'vitest'
import { DOMWrapper, enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { useShellStore } from '../../../stores/shellStore'
import ThemeSwitcher from '../ThemeSwitcher.vue'

enableAutoUnmount(afterEach)

/** Opens the menu and returns it (in Vuetify's overlay container, outside the wrapper). */
async function openMenu() {
  const wrapper = mount(ThemeSwitcher, { attachTo: document.body })
  const button = wrapper.get('button[aria-label="Appearance"]')
  expect(button.attributes('aria-haspopup')).toBe('dialog')
  expect(document.querySelector('[role=dialog]')).toBeNull()
  await button.trigger('click')
  await flushPromises()
  return new DOMWrapper(document.querySelector<HTMLElement>('[role=dialog]')!)
}

describe('ThemeSwitcher', () => {
  it('sets the theme and the background from its menu, which stays open', async () => {
    const shell = useShellStore()
    shell.dark = false
    const menu = await openMenu()

    const dark = menu.findAll('button').find((button) => button.text() === 'Dark')!
    await dark.trigger('click')
    expect(shell.dark).toBe(true)
    expect(dark.attributes('aria-pressed')).toBe('true')

    await menu.get('input[aria-label="Green"]').setValue(true)
    expect(shell.tint).toBe('green')
    await flushPromises()
    expect(document.querySelector('[role=dialog]')).not.toBeNull()
  })
})
