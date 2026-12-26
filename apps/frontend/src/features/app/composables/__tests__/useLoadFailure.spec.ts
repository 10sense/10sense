import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { msg, text, type Message } from '@shared/i18n/message'
import { describing, failure } from '@/lib/apiErrors'
import { multiadminFailure } from '@/lib/multiadminErrors'
import { bus, type Notification } from '@/lib/bus'
import { httpError } from '@/tests/apiErrors'
import { useLoadFailure } from '../useLoadFailure'

const failed = [msg('routing.routes.errors.load'), msg('errors.cause.unexpected')]
const refused = failure(httpError(403), msg('routing.routes.errors.load'))
const toasts: Notification[] = []
const onNotify = (notification: Notification) => void toasts.push(notification)

function setup(initial: Message[] | null = null) {
  const error = ref<Message[] | null>(initial)
  const scope = effectScope()
  scope.run(() => useLoadFailure(error))
  return { error, scope }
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

  it('leaves a missing privilege to a notice in its place', async () => {
    const { error, scope } = setup(refused)
    expect(toasts).toEqual([])
    // Another failure after it is one to report.
    error.value = failed
    await nextTick()
    expect(toasts).toHaveLength(1)
    scope.stop()
  })

  it('reports each source that failed, whatever became of the others', async () => {
    const other = [text('Could not load the gateways.')]
    const sources = ref<(Message[] | null)[]>([refused, null, failed])
    const scope = effectScope()
    scope.run(() => useLoadFailure(sources))
    expect(toasts.map(({ message }) => message)).toEqual([failed])
    sources.value = [refused, other, failed]
    await nextTick()
    expect(toasts.map(({ message }) => message)).toEqual([failed, other])
    scope.stop()
  })

  it('reports multi-admin failures by the answer, not by their words', () => {
    const { scope } = setup(
      describing(httpError(403), multiadminFailure(httpError(403), msg('multiadmin.errors.load')))
    )
    expect(toasts).toEqual([])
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
