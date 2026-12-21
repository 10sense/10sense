import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { text } from '@shared/i18n/message'
import { nextTick } from 'vue'
import { bus } from '../bus'
import { registerToast, toastState } from '../toast'
import ToastQueue from '../ToastQueue.vue'

const settle = async () => {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve))
}

beforeAll(() => {
  registerToast()
})

afterEach(() => {
  toastState.queued.length = 0
})

/** The buttons of the snackbar that shows `message`. */
const buttonsOf = (message: string) =>
  [...document.body.querySelectorAll<HTMLElement>('.v-snackbar')]
    .filter((snackbar) => snackbar.textContent?.includes(message))
    .flatMap((snackbar) => [...snackbar.querySelectorAll<HTMLButtonElement>('button')])

describe('toast queue', () => {
  it.each([
    ['success', 'success', 5000],
    ['info', 'info', 5000],
    ['warning', 'warning', -1],
    ['danger', 'error', -1],
  ] as const)('queues %s as a %s snackbar, timing out after %i ms', (severity, color, timeout) => {
    bus.emit('notify', { severity, message: text(`A ${severity} message`) })
    expect(toastState.queued).toEqual([{ text: `A ${severity} message`, color, timeout }])
  })

  it('replaces the waiting message with the same id', () => {
    bus.emit('notify', { severity: 'danger', message: text('Apply failed.'), id: 'apply' })
    bus.emit('notify', { severity: 'success', message: text('Applied.'), id: 'apply' })
    expect(toastState.queued).toEqual([{ text: 'Applied.', color: 'success', timeout: 5000 }])
  })

  it('keeps messages with different ids apart', () => {
    bus.emit('notify', { severity: 'success', message: text('Saved.'), id: 'a' })
    bus.emit('notify', { severity: 'success', message: text('Saved.'), id: 'b' })
    expect(toastState.queued).toHaveLength(2)
  })

  it('shows one message for the same text sent twice at once', () => {
    bus.emit('notify', { severity: 'success', message: text('Saved.') })
    bus.emit('notify', { severity: 'success', message: text('Saved.') })
    expect(toastState.queued).toHaveLength(1)
  })

  it('renders the queued text at the top of the page', async () => {
    const wrapper = mount(ToastQueue, { attachTo: document.body })
    bus.emit('notify', { severity: 'info', message: text('Hello there.') })
    await settle()
    expect(document.body.textContent).toContain('Hello there.')
    wrapper.unmount()
  })

  it.each(['info', 'warning', 'danger'] as const)(
    'offers a dismiss button on a %s message',
    async (severity) => {
      const wrapper = mount(ToastQueue, { attachTo: document.body })
      const message = `Dismissable ${severity}.`
      bus.emit('notify', { severity, message: text(message) })
      await settle()
      const labels = buttonsOf(message).map((button) => button.getAttribute('aria-label'))
      expect(labels).toEqual(['Dismiss notification'])
      wrapper.unmount()
    }
  )

  it('offers no button on a success message', async () => {
    const wrapper = mount(ToastQueue, { attachTo: document.body })
    bus.emit('notify', { severity: 'success', message: text('All saved.') })
    await settle()
    expect(document.body.textContent).toContain('All saved.')
    expect(buttonsOf('All saved.')).toEqual([])
    wrapper.unmount()
  })
})
