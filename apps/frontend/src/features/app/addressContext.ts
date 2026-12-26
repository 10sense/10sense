/**
 * The question that an address raises where it is shown, one per use case of
 * context intelligence (docs/features/context-intelligence.md in 10sense-dev):
 *
 * - `address`: who is this, and what is it doing? The default.
 * - `blocked-connection`: why was this blocked?
 * - `vpn-peer`: why is this tunnel or peer down?
 * - `where-used`: what breaks if I change this?
 * - `ids-alert`: which device is this alert about?
 * - `gateway`: what depends on this gateway?
 */
export type AddressContext =
  | 'address'
  | 'blocked-connection'
  | 'vpn-peer'
  | 'where-used'
  | 'ids-alert'
  | 'gateway'
