import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { msg, type Message } from '@shared/i18n/message'
import { bus, type Notification } from '@/lib/bus'
import { useLoadFailure } from '../useLoadFailure'

const failed = [msg('routing.routes.errors.load'), msg('errors.cause.forbidden')]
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
  it('reports a failed load as an error toast with Retry, once per failure', async () => {
    const { error, retry, scope } = setup()
    error.value = failed
    await nextTick()
    error.value = [...failed]
    await nextTick()
    expect(toasts).toEqual([
      { severity: 'danger', message: failed, action: { label: msg('common.retry'), run: retry } },
    ])

    error.value = null
    await nextTick()
    error.value = failed
    await nextTick()
    expect(toasts).toHaveLength(2)
    scope.stop()
  })

  it('reports a failure that is there already', () => {
    const { scope } = setup(failed)
    expect(toasts).toMatchObject([{ severity: 'danger', message: failed }])
    scope.stop()
  })

  it('offers no Retry without a way to load again', async () => {
    const error = ref<Message[] | null>(null)
    const scope = effectScope()
    scope.run(() => useLoadFailure(error))
    error.value = failed
    await nextTick()
    expect(toasts).toEqual([{ severity: 'danger', message: failed }])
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
})
