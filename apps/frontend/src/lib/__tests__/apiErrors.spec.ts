import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { z } from 'zod'
import { msg, text } from '@shared/i18n/message'
import { httpError, otherFailures } from '@/tests/apiErrors'
import { rendered } from '@/tests/messages'
import { firewallAnswers, failure, transportFailure, isAborted, isDenied } from '../apiErrors'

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

  it('names the status that the firewall answered with', () => {
    expect(rendered(failure(httpError(500), what))).toBe(
      'Could not load the routes. The firewall reported an error (HTTP 500).'
    )
    expect(failure(httpError(404), what)).toEqual([
      what,
      msg('errors.cause.failed', { status: 404 }),
    ])
  })

  it('advises checking the connection when nothing answered for the firewall', () => {
    for (const error of [new AxiosError('Network Error', AxiosError.ERR_NETWORK), httpError(502)]) {
      expect(failure(error, what)).toEqual([what, msg('errors.cause.unreachable')])
    }
  })

  it('does not blame the connection when the firewall was found up', () => {
    const config = { headers: new AxiosHeaders(), resent: true }
    const error = new AxiosError('timeout', AxiosError.ETIMEDOUT, config)
    expect(rendered(failure(error, what))).toBe(
      'Could not load the routes. The firewall is up, but did not answer this request.'
    )
  })

  it('does not blame the connection for a read that timed out twice', () => {
    const config = { headers: new AxiosHeaders(), timedOut: true }
    const error = new AxiosError('timeout', AxiosError.ETIMEDOUT, config)
    expect(failure(error, what)).toEqual([what, msg('errors.cause.no_answer')])
  })

  it('blames the connection when the answer was coming in as the time was up', () => {
    const config = { headers: new AxiosHeaders(), tooSlow: true }
    const error = new AxiosError('timeout', AxiosError.ETIMEDOUT, config)
    expect(rendered(failure(error, what))).toBe(
      'Could not load the routes. The connection to the firewall is too slow: the answer did not arrive in time.'
    )
  })

  it('says that the answer was unexpected for an error of our own', () => {
    expect(failure(new Error('boom'), what)).toEqual([what, msg('errors.cause.unexpected')])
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

  it('tells what a failed request says of the firewall', () => {
    const timeout = (config = {}) =>
      new AxiosError('timeout', AxiosError.ETIMEDOUT, { headers: new AxiosHeaders(), ...config })
    expect(firewallAnswers(httpError(500))).toBe(true)
    expect(firewallAnswers(new Error('boom'))).toBe(true)
    expect(firewallAnswers(timeout())).toBe(false)
    expect(firewallAnswers(httpError(502))).toBe(false)
    // Its own failure: a check found the firewall up, or the connection was too slow.
    expect(firewallAnswers(timeout({ resent: true }))).toBe(true)
    expect(firewallAnswers(timeout({ tooSlow: true }))).toBe(true)
    // A second timeout: the check that follows says.
    expect(firewallAnswers(timeout({ timedOut: true }))).toBeNull()
  })
})
