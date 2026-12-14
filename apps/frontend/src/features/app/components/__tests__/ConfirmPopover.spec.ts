import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createBootstrap } from 'bootstrap-vue-next'
import ConfirmPopover from '../ConfirmPopover.vue'

describe('ConfirmPopover', () => {
  let wrapper: VueWrapper
  let main: HTMLElement
  const onConfirm = vi.fn()
  const onPageKeydown = vi.fn()

  const trigger = () => wrapper.get<HTMLButtonElement>('#trigger').element
  const popover = () => wrapper.get<HTMLElement>('.popover').element
  function button(label: string) {
    const found = wrapper
      .findAll<HTMLButtonElement>('.popover button')
      .find((b) => (b.attributes('aria-label') ?? b.text()) === label)
    if (!found) throw new Error(`No "${label}" button`)
    return found.element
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

  const closes = () =>
    vi.waitFor(() => expect(trigger().getAttribute('aria-expanded')).toBe('false'))

  async function open() {
    // Not focused first: Safari doesn't focus a clicked button either.
    trigger().click()
    await vi.waitFor(() => expect(document.activeElement).toBe(button('Cancel')), 5000)
  }

  function mountPopover({ noHide }: { noHide: boolean }) {
    wrapper = mount(ConfirmPopover, {
      props: { title: 'Remove?', message: 'Sure?', onConfirm },
      slots: {
        target: `<template #target="{ triggerAttrs }"><button id="trigger" v-bind="triggerAttrs">Remove</button></template>`,
      },
      attachTo: main,
      global: {
        // Without layout (jsdom), BPopover takes its trigger for scrolled out of view.
        plugins: [createBootstrap({ components: { BPopover: { noHide } } })],
        // BPopover's `shown` event comes from the real transition.
        stubs: { transition: false },
      },
    })
  }

  beforeEach(async () => {
    onConfirm.mockReset()
    onPageKeydown.mockReset()
    main = document.createElement('main')
    main.tabIndex = -1
    document.body.append(main)
    main.addEventListener('keydown', onPageKeydown)

    mountPopover({ noHide: true })
    await open()
  })

  afterEach(() => {
    wrapper.unmount()
    main.remove()
  })

  it('opens named by its title, described by its message and controlled by the trigger, with focus on Cancel', () => {
    expect(trigger().getAttribute('aria-expanded')).toBe('true')
    expect(trigger().getAttribute('aria-controls')).toBe(popover().id)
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

  // BPopover stays on screen, and clickable, for a while after it is closed.
  it('confirms at most once each time it is opened', async () => {
    press('Proceed')
    press('Proceed')
    expect(onConfirm).toHaveBeenCalledTimes(1)

    await vi.waitFor(() => expect(popover().style.display).toBe('none'))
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
    ['something else is clicked', () => main.click()],
  ])('does not confirm after it closes because %s', async (_, closeIt) => {
    closeIt()
    // Still on screen, so it can still be pressed.
    expect(popover().style.display).toBe('')
    press('Proceed')
    expect(onConfirm).not.toHaveBeenCalled()

    await vi.waitFor(() => expect(popover().style.display).toBe('none'))
    await open()
    press('Proceed')
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  it('does not confirm while it fades out because its trigger is scrolled out of view', async () => {
    wrapper.unmount()
    const height = vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800)
    const width = vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(800)
    onTestFinished(() => [height, width].forEach((spy) => spy.mockRestore()))
    mountPopover({ noHide: false })
    const scrollTo = (y: number) => {
      trigger().getBoundingClientRect = () => new DOMRect(100, 100 - y, 80, 30)
      window.dispatchEvent(new Event('scroll'))
    }
    scrollTo(0)
    await open()

    scrollTo(500)
    await vi.waitFor(() => expect(popover().classList).not.toContain('show'))
    press('Proceed')
    expect(onConfirm).not.toHaveBeenCalled()

    scrollTo(0)
    await vi.waitFor(() => expect(popover().classList).toContain('show'))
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
