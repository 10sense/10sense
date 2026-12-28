import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, type SetupContext } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { text } from '@shared/i18n/message'
import { postJson } from '@/lib/api'
import { bus, type Notification } from '@/lib/bus'
import { stubbedSlice } from '@/tests/reconfigureShell'
import { useReconfigureStore } from '@/features/app/stores/reconfigureStore'
import ReconfigureOrchestrator from '../../reconfigure/ReconfigureOrchestrator.vue'
import type { PageKey } from '../../reconfigure/registry'
import PendingChangesButton from '../PendingChangesButton.vue'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  postJson: vi.fn(),
}))

enableAutoUnmount(afterEach)

// jsdom never ends the leave transition: without it the buttons stay after they go.
const stubs = {
  PendingChangesButton: false,
  'expand-x-transition': {
    setup:
      (_p: unknown, { slots }: SetupContext) =>
      () =>
        slots.default?.(),
  },
}

const saved = (what: string): Notification => ({ severity: 'success', message: text(what) })

/** The page on screen as the app shell has it: the button under the orchestrator. */
async function mountPage(page: PageKey | undefined) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', meta: { page }, component: { render: () => null } }],
  })
  await router.push('/somewhere')
  return mount(
    defineComponent({
      setup: () => () =>
        h(ReconfigureOrchestrator, null, () => [
          h('h1', { tabindex: -1 }, 'Title'),
          h(PendingChangesButton),
        ]),
    }),
    { attachTo: document.body, global: { plugins: [router], stubs } }
  )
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
const headings = () =>
  [...menu()!.querySelectorAll('.v-list-subheader')].map((item) => item.textContent?.trim())
const status = () => document.body.querySelector('.d-sr-only[role=status]')?.textContent

async function openMenu() {
  chevron().click()
  await flushPromises()
}

type Run = Mock<() => Promise<unknown>>

describe('PendingChangesButton', () => {
  let toasts: Notification[]
  const onNotify = (n: Notification) => void toasts.push(n)
  beforeEach(() => {
    setActivePinia(createPinia())
    toasts = []
    bus.on('notify', onNotify)
    vi.useFakeTimers()
  })
  afterEach(() => {
    bus.off('notify', onNotify)
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('shows nothing while nothing is pending', async () => {
    stubbedSlice('apply:dnsmasq')
    await mountPage('services/dnsmasq')
    expect(buttonOf('Apply changes')).toBeUndefined()
  })

  it('offers to apply what is pending, in the warning colour', async () => {
    const run = vi.fn(async () => ({ status: 'ok' }))
    stubbedSlice('apply:dnsmasq', run).mark()
    await mountPage('services/dnsmasq')
    const button = buttonOf('Apply changes')!
    expect(button.classList).toContain('bg-warning')
    button.click()
    await flushPromises()
    expect(run).toHaveBeenCalledOnce()
  })

  it('shows nothing of what is pending on another page, or on a page without sources', async () => {
    stubbedSlice('apply:kea').mark()
    await mountPage('services/dnsmasq')
    expect(buttonOf('Apply changes')).toBeUndefined()
    document.body.innerHTML = ''
    await mountPage(undefined)
    expect(buttonOf('Apply changes')).toBeUndefined()
  })

  it('lists every change saved until an apply succeeds', async () => {
    const dnsmasq = stubbedSlice('apply:dnsmasq')
    dnsmasq.mark(saved('Saved lan.'))
    dnsmasq.mark(saved('Saved wan.'))
    await mountPage('services/dnsmasq')
    await openMenu()
    expect(items()).toEqual(['Saved lan.', 'Saved wan.'])
    // Unique: saved again, it moves to the end.
    dnsmasq.mark(saved('Saved lan.'))
    await flushPromises()
    expect(items()).toEqual(['Saved wan.', 'Saved lan.'])
    // The count, in the button.
    expect(document.body.querySelector('.v-badge')!.textContent).toBe('2')
    expect(toasts).toEqual([])
  })

  it('lists the changes under the title of the source, the page title for one without a label', async () => {
    stubbedSlice('apply:dnsmasq').mark(saved('Saved lan.'))
    await mountPage('services/dnsmasq')
    await openMenu()
    expect(headings()).toEqual(['Dnsmasq DNS & DHCP'])
  })

  it('keeps the changes when applying fails, and says why until the next apply', async () => {
    const ids = { fails: true }
    const dnsmasq = stubbedSlice('apply:dnsmasq', async () => {
      if (ids.fails) throw new Error('down')
      return { status: 'ok' }
    })
    dnsmasq.mark(saved('Saved lan.'))
    await mountPage('services/dnsmasq')
    buttonOf('Apply changes')!.click()
    await flushPromises()
    expect(buttonOf('Apply changes')!.classList).toContain('bg-error')
    expect(menu()!.textContent).toContain('Could not apply the changes.')
    expect(status()).toContain('Could not apply the changes.')
    expect(items()).toEqual(['Saved lan.'])

    // Not a matter of time: it stays until the next apply.
    vi.advanceTimersByTime(60_000)
    await nextTick()
    expect(buttonOf('Apply changes')!.classList).toContain('bg-error')

    ids.fails = false
    buttonOf('Apply changes')!.click()
    await flushPromises()
    expect(buttonOf('Applied')).toBeDefined()
  })

  it('turns green with how applying went, then goes after 5s', async () => {
    stubbedSlice('apply:dnsmasq').mark(saved('Saved lan.'))
    await mountPage('services/dnsmasq')
    buttonOf('Apply changes')!.click()
    await flushPromises()
    expect(buttonOf('Applied')!.classList).toContain('bg-success')
    // Only the button says it: the menu stays shut, for screen readers the status.
    expect(menu()).toBeNull()
    expect(status()).toBe('Dnsmasq changes applied.')

    vi.advanceTimersByTime(5000)
    await nextTick()
    expect(buttonOf('Applied')).toBeUndefined()
    expect(buttonOf('Apply changes')).toBeUndefined()
  })

  it('starts the 5s again with the next success', async () => {
    const dnsmasq = stubbedSlice('apply:dnsmasq')
    dnsmasq.mark(saved('Saved lan.'))
    await mountPage('services/dnsmasq')
    buttonOf('Apply changes')!.click()
    await flushPromises()
    vi.advanceTimersByTime(4000)
    dnsmasq.mark(saved('Saved wan.'))
    await nextTick()
    buttonOf('Apply changes')!.click()
    await flushPromises()
    vi.advanceTimersByTime(4000)
    await nextTick()
    expect(buttonOf('Applied')).toBeDefined()
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(buttonOf('Applied')).toBeUndefined()
  })

  it('does not keep a success on show once the page is left', async () => {
    const dnsmasq = stubbedSlice('apply:dnsmasq')
    dnsmasq.mark(saved('Saved lan.'))
    const wrapper = await mountPage('services/dnsmasq')
    buttonOf('Apply changes')!.click()
    await flushPromises()
    expect(dnsmasq.pending).toBe(false)
    wrapper.unmount()
    // Nothing is on show for the top bar to count.
    const store = useReconfigureStore()
    expect(store.live['apply:dnsmasq']?.result).toBeNull()
  })

  it('asks again, not "Applied", when something was saved after the apply started', async () => {
    let finish!: () => void
    const dnsmasq = stubbedSlice(
      'apply:dnsmasq',
      () => new Promise((r) => (finish = () => r({ status: 'ok' })))
    )
    dnsmasq.mark(saved('Saved lan.'))
    await mountPage('services/dnsmasq')
    buttonOf('Apply changes')!.click()
    await flushPromises()
    dnsmasq.mark(saved('Saved wan.'))
    finish()
    await flushPromises()
    expect(buttonOf('Apply changes')).toBeDefined()
    await openMenu()
    expect(items()).toEqual(['Saved wan.'])
  })

  it('leaves the announcement of a save to its toast', async () => {
    const dnsmasq = stubbedSlice('apply:dnsmasq')
    dnsmasq.mark(saved('Saved lan.'))
    await mountPage('services/dnsmasq')
    dnsmasq.mark(saved('Saved wan.'))
    await flushPromises()
    expect(status()).toBe('')
  })

  it('lists the changes again after a reload', async () => {
    stubbedSlice('apply:dnsmasq').mark(saved('Saved lan.'))
    await nextTick()
    setActivePinia(createPinia())
    stubbedSlice('apply:dnsmasq')
    await mountPage('services/dnsmasq')
    await openMenu()
    expect(items()).toEqual(['Saved lan.'])
  })

  it('applies what was pending before a reload, on a tab without the store of what changed', async () => {
    // As an earlier visit left it. No spec here creates the store of the static routes.
    localStorage.setItem(
      '10sense.reconfigure',
      '{"apply:routes":{"pending":true,"changes":[{"severity":"success","message":{"text":"Saved lan."}}]}}'
    )
    vi.mocked(postJson).mockResolvedValue({ status: 'ok' })
    await mountPage('routing/routes')
    await openMenu()
    expect(items()).toEqual(['Saved lan.'])

    buttonOf('Apply changes')!.click()
    await flushPromises()

    expect(vi.mocked(postJson).mock.calls.map(([path]) => path)).toEqual([
      '/routes/routes/reconfigure',
    ])
    expect(buttonOf('Applied')).toBeDefined()
    expect(status()).toBe('Route changes applied.')
    expect(localStorage.getItem('10sense.reconfigure')).toBeNull()
  })

  describe('a page with two sources', () => {
    let run: { records: Run; blocklists: Run }
    beforeEach(() => {
      run = {
        records: vi.fn(async () => ({ status: 'ok' })),
        blocklists: vi.fn(async () => ({ status: 'ok' })),
      }
    })
    function slices() {
      return {
        records: stubbedSlice('apply:unbound', run.records),
        blocklists: stubbedSlice('apply:unbound-dnsbl', run.blocklists),
      }
    }

    it('is the split button of the one that is pending, under its own title', async () => {
      const { blocklists } = slices()
      blocklists.mark(saved('Saved testblocklists.'))
      await mountPage('services/unbound')
      await openMenu()
      expect(headings()).toEqual(['Blocklists'])
      expect(items()).toEqual(['Saved testblocklists.'])
      buttonOf('Apply changes')!.click()
      await flushPromises()
      expect(run.blocklists).toHaveBeenCalledOnce()
      expect(run.records).not.toHaveBeenCalled()
    })

    it('counts the sources when both are pending, and lists each with its own Apply', async () => {
      const { records, blocklists } = slices()
      records.mark(saved('Saved lan.'))
      blocklists.mark(saved('Saved testblocklists.'))
      await mountPage('services/unbound')
      expect(buttonOf('2 to apply')).toBeDefined()
      // The main part opens the menu.
      buttonOf('2 to apply')!.click()
      await flushPromises()
      expect(headings()).toEqual(['Records', 'Blocklists'])
      expect(items()).toEqual(['Saved lan.', 'Saved testblocklists.'])

      const applies = [...menu()!.querySelectorAll('button')].filter(
        (b) => b.textContent?.trim() === 'Apply changes'
      )
      expect(applies).toHaveLength(2)
      applies[1]!.click()
      await flushPromises()
      expect(run.blocklists).toHaveBeenCalledOnce()
      expect(run.records).not.toHaveBeenCalled()
      // One left: the button is its split button again.
      expect(buttonOf('Apply changes')).toBeDefined()
    })

    it('keeps its list of one source while the other is applied', async () => {
      const { records, blocklists } = slices()
      records.mark(saved('Saved lan.'))
      blocklists.mark(saved('Saved testblocklists.'))
      await mountPage('services/unbound')
      await blocklists.apply()
      await flushPromises()
      await openMenu()
      expect(items()).toEqual(['Saved lan.'])
    })
  })
})
