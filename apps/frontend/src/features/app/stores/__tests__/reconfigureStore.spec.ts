import { describe, expect, it, vi } from 'vitest'
import { nextTick, watch } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { text } from '@shared/i18n/message'
import { bus } from '@/lib/bus'
import { rendered } from '@/tests/messages'
import { useReconfigureStore, type ApplyResult, type Source } from '../reconfigureStore'

const ok = async () => ({ status: 'ok' })
const source = (run: Source['run'] = ok): Source => ({
  id: 'apply:a',
  applied: 'routing.routes.apply.applied',
  run,
})
const saved = (what: string) => ({ severity: 'success' as const, message: text(what) })

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

describe('what is pending', () => {
  it('marks a source, with what was saved, and settles it', () => {
    const store = useReconfigureStore()
    store.mark('apply:a', saved('Saved a.'))
    store.mark('apply:b')
    expect(store.saved['apply:a']).toEqual({ pending: true, changes: [saved('Saved a.')] })
    expect(store.saved['apply:b']).toEqual({ pending: true, changes: [] })
    expect(store.pendingIds).toEqual(['apply:a', 'apply:b'])

    store.settle('apply:a')
    expect(store.saved['apply:a']).toBeUndefined()
    expect(store.pendingIds).toEqual(['apply:b'])
  })

  it('lists the same change once, as the latest', () => {
    const store = useReconfigureStore()
    store.mark('apply:a', saved('Saved lan.'))
    store.mark('apply:a', saved('Saved wan.'))
    store.mark('apply:a', saved('Saved lan.'))
    expect(store.saved['apply:a']?.changes.map((c) => rendered(c.message))).toEqual([
      'Saved wan.',
      'Saved lan.',
    ])
  })

  it('adds a change to a source without marking it again', () => {
    const store = useReconfigureStore()
    store.mark('apply:a')
    store.note('apply:a', saved('Saved a.'))
    expect(store.saved['apply:a']?.changes).toEqual([saved('Saved a.')])
  })
})

describe('checkpoint', () => {
  it('settles what was marked before it', () => {
    const store = useReconfigureStore()
    store.mark('apply:a', saved('Saved a.'))
    const settle = store.checkpoint('apply:a')
    settle()
    expect(store.saved['apply:a']).toBeUndefined()
  })

  it('keeps what is marked after it, also the same change again', () => {
    const store = useReconfigureStore()
    store.mark('apply:a', saved('Saved lan.'))
    store.mark('apply:a', saved('Saved wan.'))
    const settle = store.checkpoint('apply:a')
    store.mark('apply:a', saved('Saved wan.'))
    settle()
    expect(store.saved['apply:a']?.pending).toBe(true)
    expect(store.saved['apply:a']?.changes).toEqual([saved('Saved wan.')])
  })

  it('counts the marks of each source on its own', () => {
    const store = useReconfigureStore()
    store.mark('apply:a')
    const settle = store.checkpoint('apply:a')
    store.mark('apply:b')
    settle()
    expect(store.saved['apply:a']).toBeUndefined()
    expect(store.saved['apply:b']?.pending).toBe(true)
  })
})

describe('apply', () => {
  it('applies, settles, and tells the system and its own listeners', async () => {
    const store = useReconfigureStore()
    const afterApply = vi.fn()
    const other = vi.fn()
    store.after('apply:b', other)
    const emit = vi.spyOn(bus, 'emit')
    store.after('apply:a', afterApply)
    store.mark('apply:a', saved('Saved a.'))

    const result = await store.apply(source())

    expect(result.ok).toBe(true)
    expect(result.ok && rendered(result.message)).toBe('Route changes applied.')
    expect(store.saved['apply:a']).toBeUndefined()
    expect(store.live['apply:a']).toMatchObject({ applying: false, error: null })
    expect(afterApply).toHaveBeenCalledOnce()
    expect(other).not.toHaveBeenCalled()
    expect(rendered(store.live['apply:a']?.result)).toBe('Route changes applied.')
    store.dismiss('apply:a')
    expect(store.live['apply:a']?.result).toBeNull()
    expect(emit).toHaveBeenCalledExactlyOnceWith('system:changed')
    emit.mockRestore()
  })

  it('stays pending when the status is not ok, with the reason the firewall gives', async () => {
    const store = useReconfigureStore()
    const a = source(async () => ({
      status: 'failed',
      status_msg: 'Service "unbound" failed to start.',
    }))
    store.mark('apply:a')

    const result = await store.apply(a)

    expect(result.ok).toBe(false)
    expect(rendered(!result.ok ? result.error : null)).toMatch(
      /"failed".* Service "unbound" failed to start\.$/
    )
    expect(store.saved['apply:a']?.pending).toBe(true)
    expect(store.live['apply:a']?.error).not.toBeNull()
    expect(store.pendingIds).toEqual(['apply:a'])
  })

  it('stays pending when the request fails, and forgets the error at the next apply', async () => {
    const store = useReconfigureStore()
    let fails = true
    const a = source(async () => {
      if (fails) throw new Error('down')
      return { status: 'ok' }
    })
    store.mark('apply:a')
    const failed = await store.apply(a)
    expect(rendered(!failed.ok ? failed.error : null)).toContain('Could not apply the changes.')

    fails = false
    const applying = store.apply(a)
    expect(store.live['apply:a']).toMatchObject({ applying: true, error: null })
    await applying
    expect(store.saved['apply:a']).toBeUndefined()
  })

  it('keeps what is marked while it applies', async () => {
    const store = useReconfigureStore()
    const held = deferred<unknown>()
    const a = source(() => held.promise)
    store.mark('apply:a')
    const applying = store.apply(a)
    store.mark('apply:a')
    held.resolve({ status: 'ok' })
    await applying
    expect(store.saved['apply:a']?.pending).toBe(true)
  })

  it('is one apply while it runs', async () => {
    const store = useReconfigureStore()
    const held = deferred<unknown>()
    const run = vi.fn(() => held.promise)
    const a = source(run)
    const first = store.apply(a)
    const second = store.apply(a)
    held.resolve({ status: 'ok' })
    expect(await second).toBe(await first)
    expect(run).toHaveBeenCalledOnce()
  })

  it('is reactive while it applies and after it failed', async () => {
    const store = useReconfigureStore()
    const held = deferred<unknown>()
    const a = source(() => held.promise)
    const seen: string[] = []
    watch(
      () => [store.live['apply:a']?.applying, store.live['apply:a']?.error ? 'error' : ''],
      (now) => seen.push(now.join()),
      { flush: 'sync' }
    )
    const applying = store.apply(a)
    held.resolve({ status: 'failed' })
    await applying
    expect(seen).toContain('true,')
    expect(seen.at(-1)).toBe('false,error')
  })

  it('hands the source what is pending', async () => {
    const store = useReconfigureStore()
    const run = vi.fn(ok)
    store.mark('apply:a', saved('Saved lan.'))
    store.mark('apply:a', saved('Saved wan.'))
    await store.apply(source(run))
    expect(run).toHaveBeenCalledExactlyOnceWith([saved('Saved lan.'), saved('Saved wan.')])
  })

  it('waits for every listener before it shows the result', async () => {
    const store = useReconfigureStore()
    const lists = [deferred<void>(), deferred<void>()]
    for (const { promise } of lists) store.after('apply:a', () => promise)
    const applying = store.apply(source())
    lists[0]!.resolve()
    await new Promise((resolve) => setTimeout(resolve))
    expect(store.live['apply:a']).toMatchObject({ applying: true, result: null })
    lists[1]!.resolve()
    expect((await applying).ok).toBe(true)
    expect(store.live['apply:a']?.applying).toBe(false)
  })

  it('does not tell the listeners when it failed', async () => {
    const store = useReconfigureStore()
    const listener = vi.fn()
    store.after('apply:a', listener)
    await store.apply(source(async () => ({ status: 'failed' })))
    expect(listener).not.toHaveBeenCalled()
  })

  it.each<[string, () => Promise<void>]>([
    ['rejects', () => Promise.reject(new Error('reload failed'))],
    [
      'throws',
      () => {
        throw new Error('reload failed')
      },
    ],
  ])('is applied when a listener %s, and the others still run', async (_, fails) => {
    const store = useReconfigureStore()
    const other = vi.fn()
    store.after('apply:a', fails)
    store.after('apply:a', other)
    store.mark('apply:a', saved('Saved a.'))

    const result = await store.apply(source())

    expect(result.ok).toBe(true)
    expect(other).toHaveBeenCalledOnce()
    expect(store.live['apply:a']?.error).toBeNull()
    expect(store.saved['apply:a']).toBeUndefined()
  })

  it('tells a subscriber how it went, in a setup store', async () => {
    const store = useReconfigureStore()
    const a = source()
    const results: [string, ApplyResult][] = []
    store.$onAction(({ name, args, after }) => {
      if (name === 'apply') after((result) => results.push([args[0].id, result]))
    })
    await store.apply(a)
    expect(results).toHaveLength(1)
    expect(results[0]![0]).toBe('apply:a')
    expect(results[0]![1].ok).toBe(true)
  })
})

describe('persistence', () => {
  it('survives a reload, and the key is removed once nothing is pending', async () => {
    const before = useReconfigureStore()
    before.mark('apply:a', saved('Saved a.'))
    await nextTick()
    expect(localStorage.getItem('10sense.reconfigure')).not.toBeNull()

    setActivePinia(createPinia())
    const after = useReconfigureStore()
    expect(after.saved['apply:a']).toEqual({ pending: true, changes: [saved('Saved a.')] })

    await after.apply(source())
    await nextTick()
    expect(localStorage.length).toBe(0)
  })

  it('keeps the changes when applying fails', async () => {
    const store = useReconfigureStore()
    const a = source(async () => ({ status: 'failed' }))
    store.mark('apply:a', saved('Saved a.'))
    await store.apply(a)
    await nextTick()

    setActivePinia(createPinia())
    expect(useReconfigureStore().saved['apply:a']?.changes).toEqual([saved('Saved a.')])
  })

  it('does not keep how applying went', async () => {
    const store = useReconfigureStore()
    const a = source(async () => ({ status: 'failed' }))
    store.mark('apply:a')
    await store.apply(a)

    setActivePinia(createPinia())
    expect(useReconfigureStore().live['apply:a']).toBeUndefined()
  })
})
