import { actionSlice, applySlice, dataSlice, type ApplySlice } from '@/store/slices'
import type { ParseKeys } from 'i18next'
import { msg } from '@shared/i18n/message'
import { ApplyResultSchema } from '@shared/zod/vpn/record.dto'

export type Protocol = 'wireguard' | 'openvpn' | 'ipsec'

/**
 * A protocol's apply (`/<protocol>/service/reconfigure`). WireGuard and
 * OpenVPN answer `{ result }`, IPsec `{ status }` (ApiMutableServiceControllerBase):
 * both read as the status `applySlice` expects.
 */
export function vpnApplySlice(
  protocol: Protocol,
  applied: ParseKeys,
  reconfigure: () => Promise<unknown>
): ApplySlice {
  return applySlice({
    applied,
    id: `apply:${protocol}`,
    storageKey: `10sense.vpn.${protocol}.pending`,
    async run() {
      const answer = ApplyResultSchema.parse(await reconfigure())
      return { ...answer, status: answer.status ?? answer.result ?? '' }
    },
  })
}

export interface EnableSwitchOptions {
  read(): Promise<boolean>
  /** Writes the switch; returns false when the firewall refuses. */
  write(enabled: boolean): Promise<boolean>
  apply: ApplySlice
}

/**
 * A protocol's "Enable …" switch (WireGuard's general settings, IPsec's
 * toggle). Changing it waits for an apply, as upstream.
 */
export function enableSwitchSlice(options: EnableSwitchOptions) {
  const state = dataSlice<boolean>({
    loadFailed: msg('vpn.errors.service_read'),
    fetch: options.read,
  })
  const change = actionSlice<[enabled: boolean]>({
    failed: msg('vpn.errors.service_change'),
    async run(enabled) {
      if (!(await options.write(enabled))) return []
      state.data = enabled
      options.apply.mark()
    },
  })
  return { state, change }
}

export type EnableSwitchSlice = ReturnType<typeof enableSwitchSlice>
