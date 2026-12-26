import { portText, type Endpoint } from '@/features/app/endpoint'

/** A value pf may leave out: an address or a port. */
type Part = string | number | null | undefined

/** One end of a connection, from pf's address and port: null without an address. */
export function toEndpoint(addr: Part, port: Part): Endpoint | null {
  if (addr === null || addr === undefined || addr === '') return null
  return { address: String(addr), port: port === null || port === undefined ? '' : String(port) }
}

/** One end of a connection as upstream shows it: `addr:port`; empty for none. */
export const endpointText = (endpoint: Endpoint | null) =>
  endpoint ? endpoint.address + portText(endpoint) : ''
