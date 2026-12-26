import { AxiosError } from 'axios'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { z } from 'zod'
import { msg, text } from '@shared/i18n/message'
import { httpError, otherFailures } from '@/tests/apiErrors'
import { rendered } from '@/tests/messages'
import { reactive } from 'vue'
import { failure, transportFailure, isAborted, isDenied, isRefusal } from '../apiErrors'
import { multiadminFailure } from '../multiadminErrors'

const mode = vi.hoisted(() => ({ plugin: false }))
vi.mock('../mode', () => ({
  multiMode: false,
  get pluginMode() {
    return mode.plugin
  },
}))

const what = msg('routing.routes.errors.load')

describe('failure', () => {
  it('says what failed, then names the missing privilege on a 403', () => {
    const result = failure(httpError(403), what)
    expect(result).toEqual([what, msg('errors.cause.forbidden')])
    expect(rendered(result)).toBe(
      'Could not load the routes. The API key lacks the privilege for this action.'
    )
  })

  it('speaks of the user, not an API key, on a 403 in plugin mode', () => {
    mode.plugin = true
    onTestFinished(() => void (mode.plugin = false))
    expect(rendered(failure(httpError(403), what))).toBe(
      'Could not load the routes. Your user lacks the privilege for this action.'
    )
  })

  it('returns the UserException message from the body, verbatim', () => {
    expect(failure(httpError(500, { errorMessage: 'Gateway is in use' }), what)).toEqual([
      text('Gateway is in use'),
    ])
  })

  it('replaces the config references of a refused safe delete', () => {
    const errorMessage =
      'DHCRelay -  {DHCRelay.relays.cd89fac6-c58d-4d34-83bd-fdffda0a293c}\n' +
      'Kea - LAN {Kea.dhcp4.subnets.subnet4.0b6c1b5e-6a35-4c4e-9f0a-1f2e3d4c5b6a}\n'
    expect(failure(httpError(500, { errorMessage, errorTitle: 'Item in use by' }), what)).toEqual([
      what,
      msg('errors.cause.in_use'),
    ])
  })

  it('advises checking the connection for a network error or any other failure', () => {
    for (const error of [new AxiosError('Network Error'), new Error('boom')]) {
      expect(failure(error, what)).toEqual([what, msg('errors.cause.unreachable')])
    }
    expect(rendered(failure(new Error('boom'), what))).toBe(
      'Could not load the routes. Check the connection to the firewall.'
    )
  })
  it('says that the answer was unexpected, and logs where but never what', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => log.mockRestore())
    const schema = z.object({
      user: z.object({ password: z.number(), kind: z.literal('local') }),
    })
    const { error } = schema.safeParse({ user: { password: 'hunter2', kind: 'hunter3' } })

    expect(rendered(failure(error, what))).toBe(
      'Could not load the routes. The firewall sent an unexpected answer.'
    )
    expect(log).toHaveBeenCalledTimes(1)
    const logged = JSON.stringify(log.mock.calls)
    expect(logged).toContain('user.password')
    expect(logged).toContain('user.kind')
    expect(logged).not.toContain('hunter')
  })
})

describe('isDenied', () => {
  it('names a missing privilege', () => {
    expect(isDenied(httpError(403))).toBe(true)
  })

  it.each([...otherFailures, ['a lost session', () => httpError(401)] as const])(
    'does not name %s',
    (_, error) => {
      expect(isDenied(error())).toBe(false)
    }
  )
})

describe('isRefusal', () => {
  it('goes with the message of a refusal, also through reactive state', () => {
    const state = reactive({ error: failure(httpError(403), what) })
    expect(isRefusal(state.error)).toBe(true)
    expect(isRefusal(failure(httpError(403, { errorMessage: 'No' }), what))).toBe(true)
  })

  it('does not go by the wording', () => {
    expect(isRefusal([what, msg('errors.cause.forbidden')])).toBe(false)
  })

  it('does not name a 403 of the multi-admin backend’s own API', () => {
    expect(isRefusal(multiadminFailure(httpError(403), what))).toBe(false)
  })

  it.each(otherFailures)('does not name %s', (_, error) => {
    expect(isRefusal(failure(error(), what))).toBe(false)
  })

  it('does not name a load that worked', () => {
    expect(isRefusal(null)).toBe(false)
  })
})

describe('isAborted', () => {
  it('names a request given up by its caller or by the browser', () => {
    expect(isAborted(new AxiosError('x', AxiosError.ERR_CANCELED))).toBe(true)
    expect(isAborted(new AxiosError('x', AxiosError.ECONNABORTED))).toBe(true)
    expect(isAborted(new AxiosError('x', AxiosError.ETIMEDOUT))).toBe(false)
    expect(isAborted(new Error('x'))).toBe(false)
  })
})

describe('transportFailure', () => {
  const coded = (code: string) => new AxiosError('failed', code)

  it('names a request that got no answer', () => {
    expect(transportFailure(coded(AxiosError.ERR_NETWORK))).toBe('unreachable')
    expect(transportFailure(coded(AxiosError.ETIMEDOUT))).toBe('timeout')
  })

  it('says offline when the browser has no network', () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    onTestFinished(() => online.mockRestore())
    expect(transportFailure(coded(AxiosError.ERR_NETWORK))).toBe('offline')
  })

  it('takes a proxy that answers for the firewall for an outage', () => {
    expect(transportFailure(httpError(502))).toBe('gateway')
    expect(transportFailure(httpError(503))).toBe('gateway')
    expect(transportFailure(httpError(504))).toBe('gateway')
    expect(transportFailure(httpError(500, { code: 'firewall_unreachable' }))).toBe('gateway')
  })

  it('leaves answers of the firewall, cancelled requests and other errors alone', () => {
    expect(transportFailure(httpError(500, { errorMessage: 'no' }))).toBeNull()
    expect(transportFailure(httpError(403))).toBeNull()
    expect(transportFailure(httpError(404))).toBeNull()
    expect(transportFailure(coded(AxiosError.ERR_CANCELED))).toBeNull()
    // A request the browser aborted, when the page is left.
    expect(transportFailure(coded(AxiosError.ECONNABORTED))).toBeNull()
    expect(transportFailure(new Error('x'))).toBeNull()
  })
})
