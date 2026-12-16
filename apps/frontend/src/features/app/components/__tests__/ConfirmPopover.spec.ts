import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import ConfirmPopover from '../ConfirmPopover.vue'

describe('ConfirmPopover', () => {
  let wrapper: VueWrapper
  let main: HTMLElement
  const onConfirm = vi.fn()
  const onPageKeydown = vi.fn()

  const trigger = () => wrapper.get<HTMLButtonElement>('#trigger').element
  // In Vuetify's overlay container, outside the wrapper.
  const popover = () => document.querySelector<HTMLElement>('.confirm-popover')!
  function button(label: string) {
    const found = [...popover().querySelectorAll('button')].find(
      (b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === label
    )
    if (!found) throw new Error(`No "${label}" button`)
    return found
  }

  /** A pointer or Enter press: the pressed button has the focus. */
  function press(label: string) {
    const target = button(label)
    target.focus()
    expect(document.activeElement).toBe(target)
    target.click()
  }

  function escapeFrom(target: HTMLElement) {
    target.focus()
    expect(document.activeElement).toBe(target)
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  }

  // Closed and gone. Vuetify's activator ignores clicks for 50 ms after a close.
  const closes = async () => {
    await vi.waitFor(() => expect(trigger().getAttribute('aria-expanded')).toBe('false'))
    await vi.waitFor(() => expect(document.querySelector('.confirm-popover')).toBeNull())
    await new Promise((resolve) => setTimeout(resolve, 60))
  }

  async function open() {
    // Not focused first: Safari doesn't focus a clicked button either.
    trigger().click()
    await vi.waitFor(() => expect(document.activeElement).toBe(button('Cancel')), 5000)
  }

  function mountPopover() {
    wrapper = mount(ConfirmPopover, {
      props: { title: 'Remove?', message: 'Sure?', onConfirm },
      slots: {
        target: `<template #target="{ triggerAttrs }"><button id="trigger" v-bind="triggerAttrs">Remove</button></template>`,
      },
      attachTo: main,
    })
  }

  beforeEach(async () => {
    onConfirm.mockReset()
    onPageKeydown.mockReset()
    main = document.createElement('main')
    main.tabIndex = -1
    document.body.append(main)
    main.addEventListener('keydown', onPageKeydown)

    mountPopover()
    await open()
  })

  afterEach(() => {
    wrapper.unmount()
    main.remove()
  })

  it('opens named by its title, described by its message and controlled by the trigger, with focus on Cancel', () => {
    expect(trigger().getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById(trigger().getAttribute('aria-controls')!)).toContain(popover())
    const name = document.getElementById(popover().getAttribute('aria-labelledby') ?? '')
    expect(name?.textContent).toBe('Remove?')
    const description = document.getElementById(popover().getAttribute('aria-describedby') ?? '')
    expect(description?.textContent).toBe('Sure?')
    expect(document.activeElement).toBe(button('Cancel'))
  })

  it.each(['Cancel', 'Close'])('%s closes and returns focus to the trigger', async (label) => {
    press(label)
    expect(document.activeElement).toBe(trigger())
    await closes()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it.each([
    ['a button', () => button('Proceed')],
    // Clicking the text of the popover focuses its frame (tabindex="-1").
    ['the popover itself', popover],
  ])('Escape in %s closes only the popover and returns focus', async (_, target) => {
    escapeFrom(target())
    expect(document.activeElement).toBe(trigger())
    await closes()
    expect(onConfirm).not.toHaveBeenCalled()
    // Otherwise the drawer around it would close too.
    expect(onPageKeydown).not.toHaveBeenCalled()
  })

  it('Proceed confirms, closes and returns focus to the trigger', async () => {
    press('Proceed')
    expect(onConfirm).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(trigger())
    await closes()
  })

  // It stays on screen for its transition after it is closed.
  it('confirms at most once each time it is opened', async () => {
    press('Proceed')
    press('Proceed')
    expect(onConfirm).toHaveBeenCalledTimes(1)

    await closes()
    await open()
    press('Proceed')
    press('Proceed')
    expect(onConfirm).toHaveBeenCalledTimes(2)
  })

  it('does not confirm after Cancel', () => {
    press('Cancel')
    press('Proceed')
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it.each([
    ['its trigger is pressed again', () => trigger().click()],
    [
      'something else is clicked',
      () => {
        main.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
        main.click()
      },
    ],
  ])('does not confirm after it closes because %s', async (_, closeIt) => {
    // As if still on screen while it fades out.
    const proceed = button('Proceed')
    closeIt()
    await closes()
    proceed.click()
    expect(onConfirm).not.toHaveBeenCalled()

    await open()
    press('Proceed')
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  it('leaves focus where the confirm handler puts it', () => {
    onConfirm.mockImplementation(() => main.focus())
    press('Proceed')
    expect(document.activeElement).toBe(main)
  })

  it.each([
    ['gone', () => trigger().remove()],
    ['disabled', () => (trigger().disabled = true)],
  ])('moves focus to the main content when the trigger is %s', (_, change) => {
    change()
    press('Cancel')
    expect(document.activeElement).toBe(main)
  })
})
