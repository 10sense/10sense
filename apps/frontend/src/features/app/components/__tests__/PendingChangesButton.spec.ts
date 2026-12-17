import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive } from 'vue'
import { text } from '@shared/i18n/message'
import { bus, type Notification } from '@/lib/bus'
import { handlePendingNotices, notifyPending } from '@/lib/pendingNotice'
import {
  offerPendingChanges,
  pushPendingNotice,
  type PendingApply,
} from '../../composables/pendingChanges'
import PendingChangesButton from '../PendingChangesButton.vue'

enableAutoUnmount(afterEach)

/** An apply slice that the test drives. */
const newSlice = () =>
  reactive<PendingApply>({
    pending: false,
    applying: false,
    error: null,
    marks: 0,
    apply: vi.fn(),
  })

/** A page frame of `scope`: offers the slice and shows the button. */
const mountFrame = (scope: string, slice?: PendingApply) =>
  mount(
    defineComponent({
      setup() {
        offerPendingChanges(scope, () => slice)
        return () => h('div', [h('h1', { tabindex: -1 }, 'Title'), h(PendingChangesButton)])
      },
    }),
    {
      attachTo: document.body,
      // jsdom never ends the leave transition: without it the buttons stay after they go.
      global: {
        stubs: {
          'expand-x-transition': {
            setup:
              (_p, { slots }) =>
              () =>
                slots.default?.(),
          },
        },
      },
    }
  )

/** By its label; the count badge after it aside. */
const buttonOf = (label: string) =>
  [...document.body.querySelectorAll('button')].find(
    (b) => b.textContent?.replace(/\d+$/, '').trim() === label
  )
/** The menu's activator: the button with the chevron, no text. */
const chevron = () => document.body.querySelector<HTMLButtonElement>('[aria-haspopup]')!
const menu = () => document.body.querySelector<HTMLElement>('.pending-menu')
const items = () =>
  [...menu()!.querySelectorAll('.v-list-item')].map((item) => item.textContent?.trim())
const status = () => document.body.querySelector('.d-sr-only[role=status]')?.textContent

/** Runs an apply of `slice` that ends with `after`. */
async function apply(slice: PendingApply, after: Partial<PendingApply>) {
  slice.applying = true
  await nextTick()
  Object.assign(slice, after, { applying: false })
  await flushPromises()
}

describe('PendingChangesButton', () => {
  let toasts: Notification[]
  const onNotify = (n: Notification) => void toasts.push(n)
  /** What the app shell does: handles what the tabs save. */
  let stopHandling: () => void
  beforeEach(() => {
    toasts = []
    bus.on('notify', onNotify)
    stopHandling = handlePendingNotices(pushPendingNotice)
    vi.useFakeTimers()
  })
  afterEach(() => {
    stopHandling()
    bus.off('notify', onNotify)
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('shows nothing while nothing is pending', () => {
    mountFrame('a', newSlice())
    expect(buttonOf('Apply changes')).toBeUndefined()
  })

  it('offers to apply what is pending, in the warning colour', async () => {
    const slice = newSlice()
    slice.pending = true
    mountFrame('a', slice)
    await nextTick()
    const button = buttonOf('Apply changes')!
    expect(button.classList).toContain('bg-warning')
    button.click()
    expect(slice.apply).toHaveBeenCalledOnce()
  })

  it('lists every change saved until an apply succeeds, instead of toasts', async () => {
    const slice = newSlice()
    slice.pending = true
    mountFrame('a', slice)
    notifyPending({ severity: 'success', message: text('Saved lan.') })
    notifyPending({ severity: 'success', message: text('Saved wan.') })
    await flushPromises()
    expect(toasts).toEqual([])
    chevron().click()
    await flushPromises()
    expect(items()).toEqual(['Saved lan.', 'Saved wan.'])
    // Unique: saved again, it moves to the end.
    notifyPending({ severity: 'success', message: text('Saved lan.') })
    await flushPromises()
    expect(items()).toEqual(['Saved wan.', 'Saved lan.'])
    // The count, in the button.
    expect(document.body.querySelector('.v-badge')!.textContent).toBe('2')

    // A failure keeps them: they are still pending.
    await apply(slice, { error: [text('failed')] })
    expect(menu()!.querySelectorAll('.v-list-item')).toHaveLength(2)
    vi.advanceTimersByTime(5000)
    await apply(slice, { pending: false, error: null })
    vi.advanceTimersByTime(5000)
    await nextTick()
    slice.pending = true
    await nextTick()
    chevron().click()
    await flushPromises()
    expect(menu()!.querySelectorAll('.v-list-item')).toHaveLength(0)
  })

  it('shows the changes of the tab on screen, each save listed under the slice it marked', async () => {
    // Unbound: records (overrides, forwarding, ...) and blocklists apply apart.
    const records = newSlice()
    const blocklists = newSlice()
    const recordsTab = mountFrame('a', records)
    records.marks++
    records.pending = true
    notifyPending({ severity: 'success', message: text('Saved lan.') })
    await flushPromises()

    // The blocklists tab comes in, and a blocklist is saved there.
    mountFrame('a', blocklists)
    recordsTab.unmount()
    await nextTick()
    blocklists.marks++
    blocklists.pending = true
    notifyPending({ severity: 'success', message: text('Saved testblocklists.') })
    await flushPromises()
    expect(status()).toBe('Saved testblocklists.')
    chevron().click()
    await flushPromises()
    expect(items()).toEqual(['Saved testblocklists.'])
    buttonOf('Apply changes')!.click()
    expect(blocklists.apply).toHaveBeenCalledOnce()
    expect(records.apply).not.toHaveBeenCalled()
  })

  it('shows what else of the section is pending on a tab whose own changes are not', async () => {
    const records = newSlice()
    const blocklists = newSlice()
    records.pending = true
    const recordsTab = mountFrame('a', records)
    mountFrame('a', blocklists)
    recordsTab.unmount()
    await nextTick()
    // Nothing of the blocklists pending: the records' changes stay on offer.
    buttonOf('Apply changes')!.click()
    expect(records.apply).toHaveBeenCalledOnce()
  })

  it('announces the last change, instead of a toast', async () => {
    const slice = newSlice()
    slice.pending = true
    mountFrame('a', slice)
    notifyPending({ severity: 'success', message: text('Saved lan.') })
    await flushPromises()
    expect(toasts).toEqual([])
    expect(status()).toBe('Saved lan.')
  })

  it('turns green with how applying went, once it has ended, then goes after 5s', async () => {
    const slice = newSlice()
    slice.pending = true
    mountFrame('a', slice)
    slice.applying = true
    await nextTick()
    notifyPending({ severity: 'success', message: text('Unbound changes applied.') }, 'outcome')
    await flushPromises()
    expect(status()).not.toContain('Unbound changes applied.')

    await apply(slice, { pending: false })
    expect(buttonOf('Applied')!.classList).toContain('bg-success')
    // Only the button says it: the menu stays shut, for screen readers the status.
    expect(menu()).toBeNull()
    expect(status()).toBe('Unbound changes applied.')

    vi.advanceTimersByTime(5000)
    await nextTick()
    expect(buttonOf('Applied')).toBeUndefined()
  })

  it('turns red with the reason when applying failed, then asks again after 5s', async () => {
    const slice = newSlice()
    slice.pending = true
    mountFrame('a', slice)
    await apply(slice, { error: [text('Service "unbound" failed to start.')] })
    expect(buttonOf('Apply changes')!.classList).toContain('bg-error')
    expect(menu()!.textContent).toContain('Service "unbound" failed to start.')

    vi.advanceTimersByTime(5000)
    await nextTick()
    expect(buttonOf('Apply changes')!.classList).toContain('bg-warning')
  })

  it('keeps its state from tab to tab of a section, also through a tab without a slice', async () => {
    const slice = newSlice()
    slice.pending = true
    const first = mountFrame('a', slice)
    notifyPending({ severity: 'success', message: text('Saved lan.') })
    await flushPromises()
    first.unmount()
    mountFrame('a')
    await nextTick()
    expect(buttonOf('Apply changes')).toBeDefined()
    expect(status()).toBe('Saved lan.')
  })

  it('leaves the changes of another section to it', async () => {
    const slice = newSlice()
    slice.pending = true
    mountFrame('a', slice).unmount()
    mountFrame('b')
    await flushPromises()
    expect(buttonOf('Apply changes')).toBeUndefined()
  })

  it('leaves a notification to a toast while nothing is pending', async () => {
    mountFrame('a', newSlice())
    notifyPending({ severity: 'success', message: text('Saved.') })
    await flushPromises()
    expect(toasts).toHaveLength(1)
  })
})
