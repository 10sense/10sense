import type { ParseKeys } from 'i18next'
import { postJson, type PostPath, RECONFIGURE_TIMEOUT } from '@/lib/api'
import type { Source } from '@/features/app/stores/reconfigureStore'
import { ApplyResultSchema } from '@shared/zod/vpn/record.dto'
import type { Protocol } from './serviceSlices'

/**
 * A protocol's apply (`/<protocol>/service/reconfigure`). WireGuard and
 * OpenVPN answer `{ result }`, IPsec `{ status }` (ApiMutableServiceControllerBase):
 * both read as the status the reconfigure store expects.
 */
function vpnSource(protocol: Protocol, reconfigure: PostPath, applied: ParseKeys): Source {
  return {
    id: `apply:${protocol}`,
    applied,
    async run() {
      const answer = ApplyResultSchema.parse(
        await postJson(reconfigure, {}, undefined, { timeout: RECONFIGURE_TIMEOUT })
      )
      return { ...answer, status: answer.status ?? answer.result ?? '' }
    },
  }
}

export const wireguardSource = vpnSource(
  'wireguard',
  '/wireguard/service/reconfigure',
  'vpn.wireguard.applied'
)

export const openvpnSource = vpnSource(
  'openvpn',
  '/openvpn/service/reconfigure',
  'vpn.openvpn.applied'
)

export const ipsecSource = vpnSource('ipsec', '/ipsec/service/reconfigure', 'vpn.ipsec.applied')
