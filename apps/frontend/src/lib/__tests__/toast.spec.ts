import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { text } from '@shared/i18n/message'
import { createApp, nextTick } from 'vue'
import { useToast } from 'vue-toastification'
import { bus } from '../bus'
import { registerToast } from '../toast'

// Runs the real plugin, which mounts its container on document.body.

const settle = async () => {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve))
}
const allToasts = () => [...document.querySelectorAll('.tensense-toast')]
/** Without those on their way out: jsdom never ends the leave transition. */
const toasts = () => allToasts().filter((el) => !el.matches('[class*="leave-active"]'))

beforeAll(async () => {
  registerToast(createApp({}))
  await settle()
})

afterEach(async () => {
  useToast().clear()
  await settle()
  allToasts().forEach((el) => el.remove())
})

describe('toast bridge', () => {
  it.each([
    ['success', 'success', 'status', true],
    ['info', 'info', 'status', true],
    ['warning', 'warning', 'status', false],
    ['danger', 'error', 'alert', false],
  ] as const)('shows %s as a %s toast', async (severity, type, role, times_out) => {
    bus.emit('notify', { severity, message: text(`A ${severity} message`) })
    await settle()
    const [toast] = toasts()
    expect(toast?.classList).toContain(`Vue-Toastification__toast--${type}`)
    expect(toast?.querySelector(`[role="${role}"]`)?.textContent).toBe(`A ${severity} message`)
    expect(toast?.querySelector('button[aria-label="Dismiss notification"]')).not.toBeNull()
    // Only a toast with a timeout has the (hidden) progress bar that ends it.
    expect(toast?.querySelector('.Vue-Toastification__progress-bar') !== null).toBe(times_out)
  })

  it('replaces the toast with the same id', async () => {
    bus.emit('notify', { severity: 'danger', message: text('Apply failed.'), id: 'apply' })
    await settle()
    bus.emit('notify', { severity: 'success', message: text('Applied.'), id: 'apply' })
    await settle()
    expect(toasts()).toHaveLength(1)
    expect(toasts()[0]?.textContent).toContain('Applied.')
    expect(toasts()[0]?.querySelector('[role="status"]')).not.toBeNull()
  })

  // A live region is announced when an element or its text is new.
  it.each([
    ['with an id', 'apply'],
    ['without an id', undefined],
  ])('announces a repeated message %s again, in one toast', async (_, id) => {
    const failed = { severity: 'danger', message: text('Apply failed.'), id } as const
    bus.emit('notify', failed)
    await settle()
    const first = document.querySelector('[role="alert"]')
    bus.emit('notify', failed)
    await settle()
    expect(toasts()).toHaveLength(1)
    const second = toasts()[0]?.querySelector('[role="alert"]')
    expect(second?.textContent).toBe('Apply failed.')
    expect(second).not.toBe(first)
  })

  it('shows a message again that was dismissed', async () => {
    const failed = { severity: 'danger', message: text('Apply failed.'), id: 'apply' } as const
    bus.emit('notify', failed)
    await settle()
    toasts()[0]?.querySelector('button')?.click()
    await settle()
    expect(toasts()).toHaveLength(0)
    bus.emit('notify', failed)
    await settle()
    expect(toasts()).toHaveLength(1)
  })

  it('shows one toast for the same message sent twice at once', async () => {
    bus.emit('notify', { severity: 'success', message: text('Saved.') })
    bus.emit('notify', { severity: 'success', message: text('Saved.') })
    await settle()
    expect(toasts()).toHaveLength(1)
  })
})
