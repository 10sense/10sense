import { AxiosError, type AxiosResponse } from 'axios'
import { ZodError } from 'zod'

/** The error of a request that the firewall answered with `status`. */
export function httpError(status: number, data: unknown = {}): AxiosError {
  const response = { status, data } as AxiosResponse
  return new AxiosError('failed', AxiosError.ERR_BAD_RESPONSE, undefined, undefined, response)
}

/** Failed loads that are no refusal, for `it.each`: only a 403 is one. */
export const otherFailures: [string, () => Error][] = [
  ['a 500', () => httpError(500)],
  ["the firewall's own message", () => httpError(500, { errorMessage: 'Not possible' })],
  ['an answer the schema rejects', () => new ZodError([])],
  ['no answer', () => new AxiosError('Network Error', AxiosError.ERR_NETWORK)],
]
