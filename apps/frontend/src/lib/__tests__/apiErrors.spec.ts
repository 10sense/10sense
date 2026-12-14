import { AxiosError, type AxiosResponse } from 'axios'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { z } from 'zod'
import { msg, text } from '@shared/i18n/message'
import { rendered } from '@/tests/messages'
import { failure } from '../apiErrors'

function httpError(status: number, data?: unknown): AxiosError {
  const error = new AxiosError('failed')
  error.response = { status, data } as AxiosResponse
  return error
}

const what = msg('routing.routes.errors.load')

describe('failure', () => {
  it('says what failed, then names the missing privilege on a 403', () => {
    const result = failure(httpError(403), what)
    expect(result).toEqual([what, msg('errors.cause.forbidden')])
    expect(rendered(result)).toBe(
      'Could not load the routes. The API key lacks the privilege for this action.'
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
