import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { msg, type Message } from '@shared/i18n/message'
import { bus, type Notification } from '@/lib/bus'
import { useLoadFailure } from '../useLoadFailure'

const failed = [msg('routing.routes.errors.load'), msg('errors.cause.unexpected')]
const refused = [msg('routing.routes.errors.load'), msg('errors.cause.forbidden')]
const toasts: Notification[] = []
const onNotify = (notification: Notification) => void toasts.push(notification)

function setup(initial: Message[] | null = null) {
  const error = ref<Message[] | null>(initial)
  const retry = vi.fn()
  const scope = effectScope()
  scope.run(() => useLoadFailure(error, retry))
  return { error, retry, scope }
}

beforeEach(() => {
  toasts.length = 0
  bus.on('notify', onNotify)
})
afterEach(() => {
  bus.off('notify', onNotify)
  bus.emit('api:restored')
})

describe('useLoadFailure', () => {
  it('reports a failed load as an error toast, once per failure', async () => {
    const { error, scope } = setup()
    error.value = failed
    await nextTick()
    error.value = [...failed]
    await nextTick()
    expect(toasts).toEqual([{ severity: 'danger', message: failed }])

    error.value = null
    await nextTick()
    error.value = failed
    await nextTick()
    expect(toasts).toHaveLength(2)
    scope.stop()
  })

  it('reports a failure that is there already', () => {
    const { scope } = setup(failed)
    expect(toasts).toEqual([{ severity: 'danger', message: failed }])
    scope.stop()
  })

  it('leaves a missing privilege to a notice in its place, and still loads again', async () => {
    const { error, retry, scope } = setup(refused)
    error.value = [msg('routing.routes.errors.load'), msg('errors.cause.forbidden_user')]
    await nextTick()
    expect(toasts).toEqual([])
    bus.emit('api:restored')
    expect(retry).toHaveBeenCalledOnce()
    // Another failure after it is one to report.
    error.value = failed
    await nextTick()
    expect(toasts).toHaveLength(1)
    scope.stop()
  })

  it('leaves an outage to the overlay', async () => {
    const { error, scope } = setup()
    bus.emit('api:unreachable', { cause: 'unreachable' })
    error.value = failed
    await nextTick()
    expect(toasts).toEqual([])
    scope.stop()
  })

  it('loads again what failed once the firewall answers, and nothing else', () => {
    const { error, retry, scope } = setup()
    bus.emit('api:restored')
    expect(retry).not.toHaveBeenCalled()
    error.value = failed
    bus.emit('api:restored')
    expect(retry).toHaveBeenCalledOnce()

    scope.stop()
    bus.emit('api:restored')
    expect(retry).toHaveBeenCalledOnce()
  })

  it('leaves a missing plugin to its overlay, until the reload', async () => {
    // Fresh modules: the flag lasts for the life of the page.
    vi.resetModules()
    const fresh = await import('@/lib/bus')
    const { useLoadFailure: freshUse } = await import('../useLoadFailure')
    const shown: Notification[] = []
    fresh.bus.on('notify', (notification) => void shown.push(notification))
    const error = ref<Message[] | null>(null)
    const scope = effectScope()
    scope.run(() => freshUse(error))

    fresh.bus.emit('plugin:missing')
    error.value = failed
    await nextTick()
    fresh.bus.emit('api:restored')
    error.value = null
    await nextTick()
    error.value = [...failed]
    await nextTick()
    expect(shown).toEqual([])
    scope.stop()
  })
})
