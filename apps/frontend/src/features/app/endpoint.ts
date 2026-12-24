/** One end of a connection: its port empty where it has none (e.g. ICMP). */
export interface Endpoint {
  address: string
  port: string
}

/** The port as upstream appends it: `:port`, in brackets after an IPv6 address. */
export function portText({ address, port }: Endpoint): string {
  if (port === '') return ''
  return address.includes(':') ? `:[${port}]` : `:${port}`
}
