import { actionSlice, dataSlice, type ApplySlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'

export type Protocol = 'wireguard' | 'openvpn' | 'ipsec'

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
    apply: options.apply,
    failed: msg('vpn.errors.service_change'),
    async run(enabled) {
      if (!(await options.write(enabled))) return []
      state.data = enabled
    },
  })
  return { state, change }
}

export type EnableSwitchSlice = ReturnType<typeof enableSwitchSlice>
