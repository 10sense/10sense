import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, shallowRef } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { text } from '@shared/i18n/message'
import { bus, type Notification } from '@/lib/bus'
import { notifyPending } from '@/lib/pendingNotice'
import { applySlice } from '@/store/slices'
import { RESULT_MS, useReconfigure, type ReconfigureContext } from '../context'
import ReconfigureOrchestrator from '../ReconfigureOrchestrator.vue'

enableAutoUnmount(afterEach)

const saved = (what: string): Notification => ({ severity: 'success', message: text(what) })
const slice = (id: string, run: () => Promise<unknown> = async () => ({ status: 'ok' })) =>
  applySlice({ applied: 'routing.routes.apply.applied', id, run })

let router: Router
/** What a view inside the app shell sees. */
let ctx: ReconfigureContext
const show = shallowRef(true)

beforeEach(async () => {
  setActivePinia(createPinia())
  vi.useFakeTimers()
  show.value = true
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/unbound', meta: { page: 'services/unbound' }, component: { render: () => null } },
      { path: '/kea', meta: { page: 'services/keaDhcpv4' }, component: { render: () => null } },
      { path: '/other', component: { render: () => null } },
    ],
  })
  await router.push('/unbound')
})
afterEach(() => vi.useRealTimers())

/** Applies listen while this is mounted, as a view does. */
const Listener = defineComponent({
  props: { id: { type: String, required: true }, onDone: Function, onFail: Function },
  setup(props) {
    const reconfigure = useReconfigure()
    reconfigure.onApplied(props.id, (result) => props.onDone?.(result))
    reconfigure.onFailed(props.id, (result) => props.onFail?.(result))
    return () => null
  },
})

function mountShell(listener?: Record<string, unknown>) {
  return mount(
    defineComponent({
      setup() {
        return () =>
          h(ReconfigureOrchestrator, null, () => [
            h(
              defineComponent({
                setup() {
                  ctx = useReconfigure()
                  return () => null
                },
              })
            ),
            listener && show.value ? h(Listener, listener as { id: string }) : null,
          ])
      },
    }),
    { global: { plugins: [router] } }
  )
}

const ids = (views: { id: string }[]) => views.map((view) => view.id)

describe('ReconfigureOrchestrator', () => {
  it('throws for a view outside it', () => {
    expect(() =>
      mount(
        defineComponent({
          setup() {
            useReconfigure()
            return () => null
          },
        })
      )
    ).toThrow(/ReconfigureOrchestrator/)
  })

  describe('what the page on screen has', () => {
    it('is the sources the route declares that are not idle', async () => {
      slice('apply:unbound').mark(saved('Saved lan.'))
      slice('apply:unbound-dnsbl')
      slice('apply:kea').mark()
      mountShell()
      expect(ids(ctx.page.value)).toEqual(['apply:unbound'])
      expect(ctx.page.value[0]).toMatchObject({
        phase: 'pending',
        labelKey: 'services.unbound.pending.records',
        changes: [saved('Saved lan.')],
      })

      await router.push('/kea')
      expect(ids(ctx.page.value)).toEqual(['apply:kea'])
      // The label of a source without one is the title of its page.
      expect(ctx.page.value[0]!.labelKey).toBe('services.kea.dhcpv4.title')

      await router.push('/other')
      expect(ctx.page.value).toEqual([])
    })

    it('has every source, with its pages, however the route is', async () => {
      slice('apply:unbound').mark()
      slice('apply:kea').mark()
      mountShell()
      await router.push('/other')
      expect(ids(ctx.all.value)).toEqual(['apply:unbound', 'apply:kea'])
      expect(ctx.count.value).toBe(2)
      expect(ctx.all.value[1]!.pages).toEqual([
        'services/keaDhcpv4',
        'services/keaDhcpv6',
        'services/keaDdns',
      ])
    })

    it('leaves out what no page declares', () => {
      slice('settings:something').mark()
      mountShell()
      expect(ctx.all.value).toEqual([])
      expect(ctx.count.value).toBe(0)
    })
  })

  describe('how applying goes', () => {
    it('is pending, applying, success for RESULT_MS, then idle', async () => {
      let finish!: () => void
      const unbound = slice(
        'apply:unbound',
        () => new Promise((resolve) => (finish = () => resolve({ status: 'ok' })))
      )
      unbound.mark()
      mountShell()
      expect(ctx.phase('apply:unbound')).toBe('pending')

      const applying = ctx.apply('apply:unbound')
      await nextTick()
      expect(ctx.phase('apply:unbound')).toBe('applying')
      finish()
      await applying
      expect(ctx.phase('apply:unbound')).toBe('success')
      expect(ctx.page.value[0]!.result).not.toBeNull()

      vi.advanceTimersByTime(RESULT_MS)
      expect(ctx.phase('apply:unbound')).toBe('idle')
      expect(ctx.page.value).toEqual([])
    })

    it('shows a success also when something else applied it, e.g. a button of a view', async () => {
      const unbound = slice('apply:unbound')
      unbound.mark()
      mountShell()
      await unbound.apply()
      expect(ctx.phase('apply:unbound')).toBe('success')
    })

    it('goes back to pending when something is saved after a success', async () => {
      const unbound = slice('apply:unbound')
      unbound.mark()
      mountShell()
      await unbound.apply()
      unbound.mark()
      expect(ctx.phase('apply:unbound')).toBe('pending')
    })

    it('keeps an error until the next apply, and leaving the page does not lose it', async () => {
      let fails = true
      const unbound = slice('apply:unbound', async () => ({ status: fails ? 'failed' : 'ok' }))
      unbound.mark(saved('Saved lan.'))
      mountShell()
      await ctx.apply('apply:unbound')
      expect(ctx.phase('apply:unbound')).toBe('error')

      await router.push('/other')
      vi.advanceTimersByTime(10 * RESULT_MS)
      await router.push('/unbound')
      expect(ctx.page.value[0]).toMatchObject({ phase: 'error', changes: [saved('Saved lan.')] })
      expect(ctx.page.value[0]!.error).not.toBeNull()

      fails = false
      await ctx.apply('apply:unbound')
      expect(ctx.phase('apply:unbound')).toBe('success')
    })

    it('applies in order, and stops at the first failure', async () => {
      const calls: string[] = []
      slice('apply:unbound', async () => (calls.push('records'), { status: 'failed' })).mark()
      slice('apply:unbound-dnsbl', async () => (calls.push('blocklists'), { status: 'ok' })).mark()
      mountShell()
      const results = await ctx.apply(['apply:unbound', 'apply:unbound-dnsbl'])
      expect(results.map((r) => r.ok)).toEqual([false])
      expect(calls).toEqual(['records'])
    })
  })

  describe('events', () => {
    it('tells a view that its source applied, and not another failing', async () => {
      const done = vi.fn()
      const failed = vi.fn()
      slice('apply:unbound').mark()
      slice('apply:unbound-dnsbl', async () => ({ status: 'failed' })).mark()
      mountShell({ id: 'apply:unbound', onDone: done, onFail: failed })
      await ctx.apply('apply:unbound-dnsbl')
      expect(done).not.toHaveBeenCalled()
      expect(failed).not.toHaveBeenCalled()

      await ctx.apply('apply:unbound')
      expect(done).toHaveBeenCalledOnce()
      expect(done.mock.calls[0]![0]).toMatchObject({ ok: true })
      expect(failed).not.toHaveBeenCalled()
    })

    it('tells a view that its source failed to apply', async () => {
      const done = vi.fn()
      const failed = vi.fn()
      slice('apply:unbound', async () => ({ status: 'failed' })).mark()
      mountShell({ id: 'apply:unbound', onDone: done, onFail: failed })
      await ctx.apply('apply:unbound')
      expect(failed).toHaveBeenCalledOnce()
      expect(done).not.toHaveBeenCalled()
    })

    it('stops telling a view that has gone', async () => {
      const done = vi.fn()
      slice('apply:unbound').mark()
      mountShell({ id: 'apply:unbound', onDone: done })
      show.value = false
      await nextTick()
      await ctx.apply('apply:unbound')
      expect(done).not.toHaveBeenCalled()
    })

    it('tells it also when the source itself was applied, not through the context', async () => {
      const done = vi.fn()
      const unbound = slice('apply:unbound')
      unbound.mark()
      mountShell({ id: 'apply:unbound', onDone: done })
      await unbound.apply()
      expect(done).toHaveBeenCalledOnce()
    })
  })

  describe('what is saved, until editors say for which source', () => {
    let toasts: Notification[]
    const onNotify = (n: Notification) => void toasts.push(n)
    beforeEach(() => {
      toasts = []
      bus.on('notify', onNotify)
    })
    afterEach(() => bus.off('notify', onNotify))

    it('lists it under the source of the page marked last', async () => {
      slice('apply:unbound').mark()
      slice('apply:unbound-dnsbl').mark()
      mountShell()
      notifyPending(saved('Saved testblocklists.'))
      await flushPromises()
      expect(ctx.page.value.map((s) => s.changes.length)).toEqual([0, 1])
      expect(toasts).toEqual([])
    })

    it('is a toast when the source marked last is not on the page', async () => {
      slice('apply:kea').mark()
      mountShell()
      notifyPending(saved('Saved lan.'))
      await flushPromises()
      expect(toasts).toHaveLength(1)
    })
  })
})
