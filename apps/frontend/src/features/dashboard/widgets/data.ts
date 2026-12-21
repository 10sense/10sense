import {
  SystemInformationSchema,
  SystemTimeSchema,
  type SystemInformation,
} from '@shared/zod/diagnostics/system.dto'
import { InterfacesInfoSchema } from '@shared/zod/interfaces/overview.dto'
import { GatewaySearchSchema } from '@shared/zod/routing/gateway.dto'
import { getJson } from '@/lib/api'
import { gatewaySeverity, type Severity } from '@/features/routing/gatewayStatus'

export type { Severity }

export interface NetworkInterface {
  id: string
  name: string
  device: string
  /** The firewall's own status word ("up", "no carrier"); null when it sent none. */
  status: string | null
  up: boolean
  media: string
  addresses: string[]
}

export interface Gateway {
  id: string
  name: string
  interfaceName: string
  address: string | null
  active: boolean
  status: string
  severity: Severity
  rtt: string | null
  rttd: string | null
  loss: string | null
}

export async function loadInterfaces(): Promise<NetworkInterface[]> {
  const { rows } = InterfacesInfoSchema.parse(await getJson('/interfaces/overview/interfaces_info'))
  return (
    rows
      // As upstream's widget: assigned, enabled, non-virtual interfaces only.
      .filter((row) => row.config && row.enabled !== false && row.config.virtual !== '1')
      .map((row) => ({
        id: row.identifier,
        name: row.description,
        device: row.device,
        status: row.status ?? null,
        up: row.status === 'up' || row.status === 'associated',
        media: row.media ?? row.cell_mode ?? '',
        addresses: [row.addr4, row.addr6].filter((address): address is string => !!address),
      }))
  )
}

const measured = (value: string) => (value === '~' ? null : value)

export async function loadGateways(): Promise<Gateway[]> {
  const { rows } = GatewaySearchSchema.parse(await getJson('/routing/settings/search_gateway'))
  return rows.map((row) => ({
    id: row.uuid,
    name: row.name,
    interfaceName: row.interface_descr,
    address: row.gateway ?? null,
    active: row.defaultgw,
    status: row.status,
    severity: gatewaySeverity(row.label_class),
    rtt: measured(row.delay),
    rttd: measured(row.stddev),
    loss: measured(row.loss),
  }))
}

/**
 * System information. Name and versions hardly change, so they are fetched
 * once and again only after `fresh()` says so (the Refresh button).
 */
export function systemLoader(fresh: () => boolean) {
  let information: SystemInformation | null = null
  return async () => {
    if (fresh()) information = null
    const [info, time] = await Promise.all([
      information ?? getJson('/diagnostics/system/system_information'),
      getJson('/diagnostics/system/system_time'),
    ])
    information = SystemInformationSchema.parse(info)
    return { information, time: SystemTimeSchema.parse(time) }
  }
}
