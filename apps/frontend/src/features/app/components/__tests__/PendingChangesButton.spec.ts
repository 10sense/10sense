import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive, shallowRef } from 'vue'
import type { PropType, SetupContext } from 'vue'
import { text } from '@shared/i18n/message'
import { bus, type Notification } from '@/lib/bus'
import { handlePendingNotices, notifyPending } from '@/lib/pendingNotice'
import {
  useOfferPending,
  usePendingSection,
  type PendingApply,
} from '../../composables/pendingChanges'
import { usePendingChangesStore } from '../../stores/pendingChangesStore'
import PendingChangesButton from '../PendingChangesButton.vue'

enableAutoUnmount(afterEach)

/** An apply slice that the test drives. */
const newSlice = () =>
  reactive<PendingApply>({
    pending: false,
    applying: false,
    error: null,
    markedAt: 0,
    apply: vi.fn(),
  })

// jsdom never ends the leave transition: without it the buttons stay after they go.
const stubs = {
  'expand-x-transition': {
    setup:
      (_p: unknown, { slots }: SetupContext) =>
      () =>
        slots.default?.(),
  },
}
const header = () => [h('h1', { tabindex: -1 }, 'Title'), h(PendingChangesButton)]

/** A page without tabs: offers the slice, if any, and shows the button. */
const mountPage = (slice?: PendingApply) =>
  mount(
    defineComponent({
      setup() {
        useOfferPending(() => slice)
        return () => h('div', header())
      },
    }),
    { attachTo: document.body, global: { stubs } }
  )

const Tab = defineComponent({
  props: { slice: { type: Object as PropType<PendingApply>, default: undefined } },
  setup(props) {
    useOfferPending(() => props.slice)
    return () => null
  },
})

/** A page frame with the button, and the tab inside it that `show` switches to. */
function mountFrame(slice?: PendingApply) {
  const tab = shallowRef({ key: 0, slice })
  const wrapper = mount(
    defineComponent({
      setup() {
        usePendingSection()
        return () => h('div', [...header(), h(Tab, tab.value)])
      },
    }),
    { attachTo: document.body, global: { stubs } }
  )
  return {
    unmount: () => wrapper.unmount(),
    async show(next?: PendingApply) {
      tab.value = { key: tab.value.key + 1, slice: next }
      await nextTick()
    },
  }
}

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
    stopHandling = handlePendingNotices(usePendingChangesStore().push)
    vi.useFakeTimers()
  })
  afterEach(() => {
    stopHandling()
    bus.off('notify', onNotify)
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('shows nothing while nothing is pending', () => {
    mountPage(newSlice())
    expect(buttonOf('Apply changes')).toBeUndefined()
  })

  it('offers to apply what is pending, in the warning colour', async () => {
    const slice = newSlice()
    slice.pending = true
    mountPage(slice)
    await nextTick()
    const button = buttonOf('Apply changes')!
    expect(button.classList).toContain('bg-warning')
    button.click()
    expect(slice.apply).toHaveBeenCalledOnce()
  })

  it('lists every change saved until an apply succeeds, instead of toasts', async () => {
    const slice = newSlice()
    slice.pending = true
    mountPage(slice)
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
    const frame = mountFrame(records)
    records.markedAt = 1
    records.pending = true
    notifyPending({ severity: 'success', message: text('Saved lan.') })
    await flushPromises()

    // The blocklists tab comes in, and a blocklist is saved there.
    await frame.show(blocklists)
    blocklists.markedAt = 2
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
    const frame = mountFrame(records)
    await frame.show(blocklists)
    // Nothing of the blocklists pending: the records' changes stay on offer.
    buttonOf('Apply changes')!.click()
    expect(records.apply).toHaveBeenCalledOnce()
  })

  it('announces the last change, instead of a toast', async () => {
    const slice = newSlice()
    slice.pending = true
    mountPage(slice)
    notifyPending({ severity: 'success', message: text('Saved lan.') })
    await flushPromises()
    expect(toasts).toEqual([])
    expect(status()).toBe('Saved lan.')
  })

  it('turns green with how applying went, once it has ended, then goes after 5s', async () => {
    const slice = newSlice()
    slice.pending = true
    mountPage(slice)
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
    mountPage(slice)
    await apply(slice, { error: [text('Service "unbound" failed to start.')] })
    expect(buttonOf('Apply changes')!.classList).toContain('bg-error')
    expect(menu()!.textContent).toContain('Service "unbound" failed to start.')

    vi.advanceTimersByTime(5000)
    await nextTick()
    expect(buttonOf('Apply changes')!.classList).toContain('bg-warning')
  })

  it('keeps its state from tab to tab of a page, also through a tab without a slice', async () => {
    const slice = newSlice()
    slice.pending = true
    const frame = mountFrame(slice)
    notifyPending({ severity: 'success', message: text('Saved lan.') })
    await flushPromises()
    await frame.show()
    expect(buttonOf('Apply changes')).toBeDefined()
    expect(status()).toBe('Saved lan.')
  })

  it.each([
    ['while it applies', { applying: true }],
    ['just after it succeeded', { pending: false }],
    ['just after it failed', { error: [text('boom')] }],
  ])('shows nothing of a page left %s on another page', async (_, after) => {
    const slice = newSlice()
    slice.pending = true
    const page = mountPage(slice)
    if ('applying' in after) slice.applying = true
    else await apply(slice, after)
    page.unmount()
    mountPage()
    await flushPromises()
    expect(buttonOf('Apply changes')).toBeUndefined()
    expect(buttonOf('Applied')).toBeUndefined()
  })

  it('no longer lists what an apply that ended on another page applied', async () => {
    const slice = newSlice()
    slice.pending = true
    const page = mountPage(slice)
    notifyPending({ severity: 'success', message: text('Saved lan.') })
    await flushPromises()
    slice.applying = true
    page.unmount()
    Object.assign(slice, { pending: false, applying: false })
    slice.pending = true
    mountPage(slice)
    await flushPromises()
    expect(status()).toBe('')
  })

  it('keeps what is saved while an apply runs, also the same change again', async () => {
    const slice = newSlice()
    slice.pending = true
    mountPage(slice)
    notifyPending({ severity: 'success', message: text('Saved lan.') })
    notifyPending({ severity: 'success', message: text('Saved wan.') })
    await flushPromises()
    slice.applying = true
    notifyPending({ severity: 'success', message: text('Saved lan.') })
    await flushPromises()
    slice.applying = false
    await nextTick()
    vi.advanceTimersByTime(5000)
    await nextTick()
    chevron().click()
    await flushPromises()
    expect(items()).toEqual(['Saved lan.'])
  })

  it('shows the success of one slice before asking for another, which keeps its list', async () => {
    const records = newSlice()
    const blocklists = newSlice()
    records.pending = true
    const frame = mountFrame(records)
    await frame.show(blocklists)
    blocklists.markedAt = 1
    blocklists.pending = true
    notifyPending({ severity: 'success', message: text('Saved testblocklists.') })
    await flushPromises()
    await frame.show(records)
    await apply(records, { pending: false })
    expect(buttonOf('Applied')).toBeDefined()

    vi.advanceTimersByTime(5000)
    await nextTick()
    expect(buttonOf('Apply changes')).toBeDefined()
    expect(status()).toBe('Saved testblocklists.')
  })

  it('leaves a notification to a toast while nothing is pending', async () => {
    mountPage(newSlice())
    notifyPending({ severity: 'success', message: text('Saved.') })
    await flushPromises()
    expect(toasts).toHaveLength(1)
  })
})
