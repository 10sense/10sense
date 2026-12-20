/** A value pf may leave out: an address or a port. */
type Part = string | number | null | undefined

/** One end of a connection: its port empty where it has none (e.g. ICMP). */
export interface Endpoint {
  address: string
  port: string
}

/** One end of a connection, from pf's address and port: null without an address. */
export function toEndpoint(addr: Part, port: Part): Endpoint | null {
  if (addr === null || addr === undefined || addr === '') return null
  return { address: String(addr), port: port === null || port === undefined ? '' : String(port) }
}

/** The port as upstream appends it: `:port`, in brackets after an IPv6 address. */
export function portText({ address, port }: Endpoint): string {
  if (port === '') return ''
  return address.includes(':') ? `:[${port}]` : `:${port}`
}

/** One end of a connection as upstream shows it: `addr:port`; empty for none. */
export const endpointText = (endpoint: Endpoint | null) =>
  endpoint ? endpoint.address + portText(endpoint) : ''
