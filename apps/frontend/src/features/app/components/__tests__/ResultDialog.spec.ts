import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import ResultDialog from '../ResultDialog.vue'

enableAutoUnmount(afterEach)
beforeEach(() => {
  document.body.innerHTML = ''
})

const mountDialog = (
  color: 'success' | 'error' | 'warning',
  slots: Record<string, string> = { default: 'All done.' }
) =>
  mount(ResultDialog, {
    props: { modelValue: true, color, title: 'Result', 'onUpdate:modelValue': () => {} },
    slots,
    attachTo: document.body,
  })

const dialog = () => document.querySelector('[role="dialog"]')!

describe('ResultDialog', () => {
  it.each([
    ['success', 'text-success'],
    ['error', 'text-error'],
    ['warning', 'text-warning'],
  ] as const)('colours the icon and border for %s', async (color, iconClass) => {
    mountDialog(color)
    await flushPromises()
    expect(dialog().querySelector(`.v-icon.${iconClass}`)).not.toBeNull()
    expect(dialog().querySelector('.v-card')!.className).toContain(`border-${color}`)
    expect(dialog().textContent).toContain('Result')
    expect(dialog().textContent).toContain('All done.')
  })

  it('closes with its button by default', async () => {
    const wrapper = mountDialog('success')
    await flushPromises()
    dialog().querySelector<HTMLButtonElement>('button')!.click()
    await flushPromises()
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  it('has the action slot in place of the close button', async () => {
    mountDialog('error', { default: 'Failed.', action: '<a href="/next">Next</a>' })
    await flushPromises()
    expect(dialog().querySelector('button')).toBeNull()
    expect(dialog().querySelector('a')!.textContent).toBe('Next')
  })
})
