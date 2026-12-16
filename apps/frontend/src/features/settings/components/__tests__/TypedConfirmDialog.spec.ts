import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DOMWrapper, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import AppDialog from '@/features/app/components/AppDialog.vue'
import TypedConfirmDialog from '../TypedConfirmDialog.vue'

const effect = 'This erases the configuration and powers the firewall off.'

let wrapper: VueWrapper

function mountDialog(props: Record<string, unknown> = {}) {
  wrapper = mount(TypedConfirmDialog, {
    props: {
      modelValue: true,
      title: 'Reset to factory defaults?',
      effect,
      word: 'RESET',
      confirmLabel: 'Reset and power off',
      'onUpdate:modelValue': (modelValue: boolean) => wrapper.setProps({ modelValue }),
      ...props,
    },
    attachTo: document.body,
    // The dialog opens and closes in the hooks of the real transition.
    global: { stubs: { transition: false } },
  })
}

// The dialog is teleported to <body>.
const body = new DOMWrapper(document.body)
const dialog = () => body.find('[role=dialog]')
const input = () => dialog().find<HTMLInputElement>('input')
const button = (name: string) => {
  const found = dialog()
    .findAll<HTMLButtonElement>('button')
    .find((b) => (b.attributes('aria-label') ?? b.text()).includes(name))
  if (!found) throw new Error(`No button "${name}"`)
  return found
}
const confirmButton = () => button('Reset and power off')
/** What Enter in the field does; jsdom has no implicit submission. */
const pressEnter = () => dialog().find('form').trigger('submit')
const confirms = () => wrapper.emitted('confirm') ?? []
const closes = () => wrapper.emitted('update:modelValue') ?? []

// Opening and closing take a few timers and animation frames.
// Closed, the dialog is hidden or not rendered at all.
const isOpen = () => dialog().exists() && dialog().isVisible()
const shown = () => vi.waitFor(() => expect(isOpen()).toBe(true))
const hidden = () => vi.waitFor(() => expect(isOpen()).toBe(false))

/** Long enough for an unwanted close to happen. */
async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 50))
  await flushPromises()
}

beforeEach(() => {
  document.body.innerHTML = ''
})
afterEach(() => wrapper.unmount())

describe('TypedConfirmDialog', () => {
  it('is hidden while closed', () => {
    mountDialog({ modelValue: false })
    expect(isOpen()).toBe(false)
  })

  it('opens as a modal dialog named by its title, and says the effect', async () => {
    mountDialog({ modelValue: false })
    await wrapper.setProps({ modelValue: true })
    await shown()
    expect(dialog().attributes('aria-modal')).toBe('true')
    const title = document.getElementById(dialog().attributes('aria-labelledby')!)
    expect(title?.textContent?.trim()).toBe('Reset to factory defaults?')
    expect(title?.tagName).toBe('H2')
    const described = document.getElementById(dialog().attributes('aria-describedby')!)
    expect(described?.textContent).toContain(effect)
  })

  it('labels the field with the word to type', () => {
    mountDialog()
    expect(input().element.labels?.[0]?.textContent).toBe('Type "RESET" to confirm')
  })

  it.each(['', 'RESE', 'reset', 'RESET NOW'])('does not confirm "%s"', async (typed) => {
    mountDialog()
    await input().setValue(typed)
    expect(confirmButton().element.disabled).toBe(true)
    await confirmButton().trigger('click')
    await pressEnter()
    expect(confirms()).toHaveLength(0)
  })

  it.each(['RESET', ' RESET '])('confirms once "%s" is typed', async (typed) => {
    mountDialog()
    await input().setValue(typed)
    expect(confirmButton().element.disabled).toBe(false)
    confirmButton().element.click()
    await flushPromises()
    expect(confirms()).toHaveLength(1)
  })

  it('leaves closing to the caller', async () => {
    mountDialog()
    await input().setValue('RESET')
    await pressEnter()
    await settle()
    expect(closes()).toHaveLength(0)
    expect(dialog().isVisible()).toBe(true)
  })

  it('emits once when confirmed twice, even in the same tick', async () => {
    mountDialog()
    await input().setValue('RESET')
    confirmButton().element.click()
    confirmButton().element.click()
    await pressEnter()
    confirmButton().element.click()
    expect(confirms()).toHaveLength(1)
  })

  it('has no tab stops besides its own controls', async () => {
    mountDialog({ modelValue: false })
    await wrapper.setProps({ modelValue: true })
    await shown()
    expect(dialog().find('div[tabindex="0"]').exists()).toBe(false)
  })

  it('cannot be confirmed or closed while busy', async () => {
    mountDialog()
    await input().setValue('RESET')
    await wrapper.setProps({ busy: true })
    expect(confirmButton().attributes('aria-disabled')).toBe('true')
    await confirmButton().trigger('click')
    await pressEnter()
    await button('Cancel').trigger('click')
    await dialog().trigger('keydown', { key: 'Escape' })
    await dialog().trigger('mousedown', { button: 0 })
    await settle()
    expect(confirms()).toHaveLength(0)
    expect(closes()).toHaveLength(0)
    expect(dialog().findAll('button[aria-label=Close]')).toHaveLength(0)
  })

  it('keeps the confirm button and the field focusable while busy', async () => {
    mountDialog()
    await input().setValue('RESET')
    confirmButton().element.focus()
    await wrapper.setProps({ busy: true })
    expect(document.activeElement).toBe(confirmButton().element)
    expect(confirmButton().element.disabled).toBe(false)
    expect(input().element.disabled).toBe(false)
    expect(input().element.readOnly).toBe(true)
  })

  it('starts the focus on the field', async () => {
    mountDialog({ modelValue: false })
    await wrapper.setProps({ modelValue: true })
    await shown()
    expect(wrapper.findComponent(AppDialog).props('initialFocus')).toBe(`#${input().element.id}`)
    await vi.waitFor(() => expect(document.activeElement).toBe(input().element))
  })

  it.each([
    ['once confirmed', {}],
    ['while busy', { busy: true }],
  ])('looks disabled %s', async (_, props) => {
    mountDialog()
    await input().setValue('RESET')
    expect(confirmButton().classes()).not.toContain('v-btn--disabled')
    await pressEnter()
    await wrapper.setProps(props)
    expect(confirmButton().classes()).toContain('v-btn--disabled')
    expect(confirmButton().attributes('aria-disabled')).toBe('true')
  })

  it('announces why the action failed, each time it fails', async () => {
    mountDialog()
    const region = () => dialog().find('[role=alert]')
    expect(region().text()).toBe('')
    const { element } = region()
    for (let i = 0; i < 2; i++) {
      await wrapper.setProps({ busy: true })
      // Emptied, so that the same message is announced again.
      expect(region().text()).toBe('')
      await wrapper.setProps({ busy: false, error: 'Could not reset the firewall.' })
      expect(region().text()).toBe('Could not reset the firewall.')
      expect(region().element).toBe(element)
    }
  })

  it('can be confirmed again after the action failed', async () => {
    mountDialog()
    await input().setValue('RESET')
    await pressEnter()
    await wrapper.setProps({ busy: true })
    await wrapper.setProps({ busy: false })
    // The word has to be typed again after a failure.
    await pressEnter()
    expect(confirms()).toHaveLength(1)
    await input().setValue('RESET')
    await pressEnter()
    expect(confirms()).toHaveLength(2)
  })

  it('empties the field when the action ends, and needs the word again', async () => {
    mountDialog()
    await input().setValue('RESET')
    await pressEnter()
    await wrapper.setProps({ busy: true })
    expect(input().element.value).toBe('RESET')
    await wrapper.setProps({ busy: false, error: 'Could not reset the firewall.' })
    expect(input().element.value).toBe('')
    expect(confirmButton().element.disabled).toBe(true)
  })

  it('puts the focus back in the field after a failure', async () => {
    mountDialog()
    await shown()
    await input().setValue('RESET')
    confirmButton().element.focus()
    await confirmButton().trigger('click')
    await wrapper.setProps({ busy: true })
    await wrapper.setProps({ busy: false, error: 'Could not reset the firewall.' })
    await flushPromises()
    expect(document.activeElement).toBe(input().element)
  })

  it('stays locked when the caller only clears its error', async () => {
    mountDialog()
    await input().setValue('RESET')
    await pressEnter()
    await wrapper.setProps({ error: 'Could not reset the firewall.' })
    await input().setValue('RESET')
    await pressEnter()
    expect(confirms()).toHaveLength(2)
    await wrapper.setProps({ error: undefined })
    await input().setValue('RESET')
    await pressEnter()
    expect(confirms()).toHaveLength(2)
  })

  it('has no gate for an empty word, so it never confirms', async () => {
    mountDialog({ word: '' })
    await input().setValue('')
    expect(confirmButton().element.disabled).toBe(true)
    await pressEnter()
    expect(confirms()).toHaveLength(0)
  })

  it('can be confirmed again once the caller reports an error, whether or not it was busy', async () => {
    mountDialog()
    await input().setValue('RESET')
    await pressEnter()
    expect(confirms()).toHaveLength(1)
    await pressEnter()
    expect(confirms()).toHaveLength(1)
    await wrapper.setProps({ error: 'Could not reset the firewall.' })
    // Not locked, but the word is gone.
    expect(confirmButton().attributes('aria-disabled')).toBeUndefined()
    expect(input().element.value).toBe('')
    await input().setValue('RESET')
    expect(confirmButton().element.disabled).toBe(false)
    await pressEnter()
    expect(confirms()).toHaveLength(2)
  })

  it('does not show an error left over from before it was opened', async () => {
    mountDialog({ modelValue: false, error: 'Old error.' })
    const region = () => dialog().find('[role=alert]')
    await wrapper.setProps({ modelValue: true })
    await shown()
    expect(region().text()).toBe('')
    // The same message again, from a new attempt.
    await input().setValue('RESET')
    await pressEnter()
    await wrapper.setProps({ busy: true })
    await wrapper.setProps({ busy: false })
    expect(region().text()).toBe('Old error.')
  })

  it('shows a new error after it was opened', async () => {
    mountDialog({ modelValue: false, error: 'Old error.' })
    await wrapper.setProps({ modelValue: true })
    await shown()
    await wrapper.setProps({ error: 'New error.' })
    expect(dialog().find('[role=alert]').text()).toBe('New error.')
  })

  it('labels the spinner of a running action "Loading…"', async () => {
    mountDialog({ busy: true })
    expect(confirmButton().get('[role=progressbar]').attributes('aria-label')).toBe('Loading…')
  })

  it.each<[string, () => Promise<unknown>]>([
    ['Cancel', () => button('Cancel').trigger('click')],
    ['the close button', () => button('Close').trigger('click')],
    ['Escape', () => dialog().trigger('keydown', { key: 'Escape' })],
  ])('closes on %s without confirming', async (_, close) => {
    mountDialog()
    await input().setValue('RESET')
    await close()
    await hidden()
    expect(closes()).toEqual([[false]])
    expect(confirms()).toHaveLength(0)
  })

  it('starts empty each time it opens', async () => {
    mountDialog()
    await input().setValue('RESET')
    await pressEnter()
    await wrapper.setProps({ modelValue: false })
    await hidden()
    await wrapper.setProps({ modelValue: true })
    await shown()
    expect(input().element.value).toBe('')
    expect(confirmButton().element.disabled).toBe(true)
    await input().setValue('RESET')
    await pressEnter()
    expect(confirms()).toHaveLength(2)
  })
})
