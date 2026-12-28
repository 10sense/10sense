import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { msg, text, type Message } from '@shared/i18n/message'
import ErrorPopover from '../ErrorPopover.vue'

const FAILED = [msg('app.service_control.errors.stop')]

describe('ErrorPopover', () => {
  let wrapper: VueWrapper
  let main: HTMLElement
  const onDismiss = vi.fn()
  const onClick = vi.fn()

  const trigger = () => wrapper.get<HTMLButtonElement>('#trigger').element
  // In Vuetify's overlay container, outside the wrapper.
  const popover = () => document.querySelector<HTMLElement>('.error-popover')
  const opens = () => vi.waitFor(() => expect(popover()).not.toBeNull())
  const closes = () => vi.waitFor(() => expect(popover()).toBeNull())

  function mountPopover(error: Message[] | null) {
    wrapper = mount(ErrorPopover, {
      props: { error, onDismiss },
      slots: {
        target: `<template #target="{ triggerAttrs }"><button id="trigger" v-bind="triggerAttrs">Stop</button></template>`,
      },
      attachTo: main,
    })
    trigger().addEventListener('click', onClick)
  }

  beforeEach(() => {
    onDismiss.mockReset()
    onClick.mockReset()
    main = document.createElement('main')
    main.tabIndex = -1
    document.body.append(main)
  })

  afterEach(() => {
    wrapper.unmount()
    main.remove()
  })

  it('is closed without an error, and a click on its control does not open it', async () => {
    mountPopover(null)
    trigger().click()
    await wrapper.vm.$nextTick()
    expect(onClick).toHaveBeenCalledOnce()
    expect(popover()).toBeNull()
    expect(trigger().getAttribute('aria-haspopup')).toBeNull()
    expect(trigger().getAttribute('aria-describedby')).toBeNull()
  })

  it('opens with the error as an alert that describes its control, and leaves the focus', async () => {
    mountPopover(null)
    trigger().focus()
    await wrapper.setProps({ error: FAILED })
    await opens()
    expect(popover()!.getAttribute('role')).toBe('alert')
    expect(popover()!.textContent).toContain('Could not stop the service.')
    const description = document.getElementById(trigger().getAttribute('aria-describedby') ?? '')
    expect(description?.textContent).toBe('Could not stop the service.')
    // Also after the menu has had its frames to move it.
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(document.activeElement).toBe(trigger())
  })

  it('shows the next error in place of the first', async () => {
    mountPopover(FAILED)
    await opens()
    await wrapper.setProps({ error: [text('Another reason')] })
    expect(popover()!.textContent).toContain('Another reason')
    expect(document.querySelectorAll('.error-popover')).toHaveLength(1)
  })

  it('closes when its error is dropped, without asking for it', async () => {
    mountPopover(FAILED)
    await opens()
    await wrapper.setProps({ error: null })
    await closes()
    expect(onDismiss).not.toHaveBeenCalled()
    expect(trigger().getAttribute('aria-describedby')).toBeNull()
  })

  it.each([
    [
      'its close button',
      () => popover()!.querySelector<HTMLButtonElement>('button[aria-label="Close"]')!.click(),
    ],
    [
      'Escape on its control',
      () => {
        trigger().focus()
        trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      },
    ],
    [
      'a click outside',
      () => {
        main.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
        main.click()
      },
    ],
  ])('asks to be dismissed by %s, and stays open until its error is dropped', async (_, act) => {
    mountPopover(FAILED)
    await opens()
    act()
    // More than once is fine (Vuetify closes a menu on the press and on the click): dropping an error twice is dropping it.
    await vi.waitFor(() => expect(onDismiss).toHaveBeenCalled())
    expect(popover()).not.toBeNull()
    await wrapper.setProps({ error: null })
    await closes()
  })
})
