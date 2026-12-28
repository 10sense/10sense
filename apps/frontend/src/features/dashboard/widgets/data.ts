import {
  SystemDiskSchema,
  SystemInformationSchema,
  SystemMbufSchema,
  SystemResourcesSchema,
  SystemSwapSchema,
  SystemTemperatureSchema,
  SystemTimeSchema,
  type SystemInformation,
} from '@shared/zod/diagnostics/system.dto'
import { PfStatesCountSchema } from '@shared/zod/firewall/pfDiagnostics.dto'
import { InterfacesInfoSchema } from '@shared/zod/interfaces/overview.dto'
import { GatewaySearchSchema } from '@shared/zod/routing/gateway.dto'
import {
  KeaDhcpv4GetSchema,
  KeaDhcpv6GetSchema,
  Lease4SearchSchema,
  Lease6SearchSchema,
} from '@shared/zod/services/kea.dto'
import { DnsmasqLeaseLimitSchema, LeaseSearchSchema } from '@shared/zod/services/dnsmasq.dto'
import { AuthoritySearchSchema } from '@shared/zod/settings/certificates/authorities.dto'
import { CertificateSearchSchema } from '@shared/zod/settings/certificates/certificates.dto'
import { TrafficCountersSchema } from '@shared/zod/reporting/traffic.dto'
import { DashboardPictureSchema, ProductFeedSchema } from '@shared/zod/core/dashboard.dto'
import { getJson, postSearch } from '@/lib/api'
import { htmlText } from '@/lib/safeHtml'
import { formatBytes } from '@/lib/format'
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

/** A DHCP lease as the lease widgets show it. */
export interface DhcpLease {
  address: string
  /** Empty when the client sent none ('*' to dnsmasq). */
  hostname: string
  mac: string
  /** Unix time. */
  expire: number
}

export interface DhcpLeases {
  /** The server is off: nothing else is read. */
  disabled: boolean
  /** The newest, at most the number asked for (per address family for Kea). */
  leases: DhcpLease[]
  total: number
}

const newestFirst = (count: number) => ({ rowCount: count, sort: { expire: 'desc' as const } })
const leaseOf = (row: { address: string; hostname: string; hwaddr: string; expire: number }) => ({
  address: row.address,
  hostname: row.hostname === '*' ? '' : row.hostname,
  mac: row.hwaddr,
  expire: row.expire,
})

/** KeaLeases.js: the newest leases of both families, and the counts of all of them. */
export async function loadKeaLeases(
  count: number
): Promise<DhcpLeases & { active: number; inactive: number }> {
  const [v4, v6] = await Promise.all([getJson('/kea/dhcpv4/get'), getJson('/kea/dhcpv6/get')])
  const on =
    KeaDhcpv4GetSchema.parse(v4).dhcpv4.general.enabled === '1' ||
    KeaDhcpv6GetSchema.parse(v6).dhcpv6.general.enabled === '1'
  if (!on) return { disabled: true, leases: [], total: 0, active: 0, inactive: 0 }
  const [leases4, leases6] = await Promise.all([
    postSearch('/kea/leases4/search', newestFirst(count)).then((a) => Lease4SearchSchema.parse(a)),
    postSearch('/kea/leases6/search', newestFirst(count)).then((a) => Lease6SearchSchema.parse(a)),
  ])
  const sum = (key: 'active' | 'inactive' | 'total') =>
    (leases4.stats?.[key] ?? 0) + (leases6.stats?.[key] ?? 0)
  return {
    disabled: false,
    leases: [...leases4.rows, ...leases6.rows].map(leaseOf).sort((a, b) => b.expire - a.expire),
    active: sum('active'),
    inactive: sum('inactive'),
    total: sum('total'),
  }
}

/** Upstream's lease limit when `dhcp.lease_max` is left empty. */
const DNSMASQ_LEASE_MAX = 1000

/** DnsmasqLeases.js: the newest leases, and how many of `dhcp.lease_max` are taken. */
export async function loadDnsmasqLeases(count: number): Promise<DhcpLeases & { max: number }> {
  const { dnsmasq } = DnsmasqLeaseLimitSchema.parse(await getJson('/dnsmasq/settings/get'))
  const max = Number(dnsmasq.dhcp.lease_max) || DNSMASQ_LEASE_MAX
  if (dnsmasq.enable !== '1') return { disabled: true, leases: [], total: 0, max }
  const answer = LeaseSearchSchema.parse(
    await postSearch('/dnsmasq/leases/search', newestFirst(Math.max(1, count)))
  )
  return {
    disabled: false,
    leases: answer.rows.map(leaseOf),
    total: answer.total ?? answer.rows.length,
    max,
  }
}

/** An authority or certificate, by when it expires. */
export interface Expiring {
  id: string
  kind: 'ca' | 'cert'
  name: string
  commonName: string
  /** Unix time; null when the firewall sent none. */
  validTo: number | null
}

/** Certificates.js: the authorities and certificates of the trust store. */
export async function loadCertificates(): Promise<Expiring[]> {
  const [authorities, certificates] = await Promise.all([
    postSearch('/trust/ca/search').then((a) => AuthoritySearchSchema.parse(a)),
    postSearch('/trust/cert/search').then((a) => CertificateSearchSchema.parse(a)),
  ])
  const item =
    (kind: Expiring['kind']) =>
    (row: { uuid: string; descr: string; commonname: string; valid_to: string }): Expiring => ({
      id: row.uuid,
      kind,
      name: row.descr,
      commonName: row.commonname,
      validTo: Number(row.valid_to) || null,
    })
  return [...authorities.rows.map(item('ca')), ...certificates.rows.map(item('cert'))]
}

/** How much of something is in use, of how much there is. */
export interface Usage {
  used: number
  total: number
}

/** An amount in MB (MiB, as the firewall counts them) written out: "826 MiB". */
export const formatMegabytes = (mb: number) => formatBytes(mb * 1024 ** 2)

/** Memory.js: in MB; ZFS's cache (ARC) apart from the rest in use, 0 without ZFS. */
export async function loadMemory(): Promise<Usage & { arc: number }> {
  const { memory } = SystemResourcesSchema.parse(
    await getJson('/diagnostics/system/system_resources')
  )
  return { used: memory.used_frmt, arc: memory.arc_frmt ?? 0, total: memory.total_frmt }
}

export interface Disk extends Usage {
  device: string
  type: string
  mountpoint: string
  /** As the firewall worked it out (df's capacity). */
  percent: number
}

/** Disk.js: each mounted file system, in bytes. */
export async function loadDisks(): Promise<Disk[]> {
  const { devices } = SystemDiskSchema.parse(await getJson('/diagnostics/system/system_disk'))
  return devices.map((device) => ({
    device: device.device,
    type: device.type,
    mountpoint: device.mountpoint,
    used: device.used_bytes,
    total: device.total_bytes,
    percent: device.used_pct,
  }))
}

/** Swap.js: all swap devices together, in MB; a total of 0 without swap. */
export async function loadSwap(): Promise<Usage> {
  const { swap } = SystemSwapSchema.parse(await getJson('/diagnostics/system/system_swap'))
  const kb = (key: 'used' | 'total') => swap.reduce((sum, device) => sum + device[key], 0)
  return { used: Math.floor(kb('used') / 1024), total: Math.floor(kb('total') / 1024) }
}

/** Mbuf.js: the mbuf clusters in use, of the limit. */
export async function loadMbuf(): Promise<Usage> {
  const statistics = SystemMbufSchema.parse(await getJson('/diagnostics/system/system_mbuf'))[
    'mbuf-statistics'
  ]
  return { used: statistics['cluster-total'], total: statistics['cluster-max'] }
}

/** FirewallStates.js: pf's states, of the limit. */
export async function loadFirewallStates(): Promise<Usage> {
  const { current, limit } = PfStatesCountSchema.parse(
    await getJson('/diagnostics/firewall/pf_states')
  )
  return { used: current, total: limit }
}

export interface ThermalSensor {
  device: string
  /** As upstream labels it: its kind and number, e.g. "CPU 0". */
  label: string
  celsius: number
}

/** ThermalSensors.js: the sensors the thermal sensor setting makes available. */
export async function loadThermalSensors(): Promise<ThermalSensor[]> {
  const sensors = SystemTemperatureSchema.parse(
    await getJson('/diagnostics/system/system_temperature')
  )
  return sensors.map((sensor) => ({
    device: sensor.device,
    label: `${sensor.type_translated} ${sensor.device_seq}`,
    celsius: sensor.temperature,
  }))
}

/** An interface's counters since it came up. */
export interface InterfaceCounters {
  id: string
  name: string
  bytesIn: number
  bytesOut: number
  packetsIn: number
  packetsOut: number
  errorsIn: number
  errorsOut: number
  collisions: number
}

/** InterfaceStatistics.js and Traffic.js: the counters of each assigned, enabled interface. */
export async function loadInterfaceCounters(): Promise<InterfaceCounters[]> {
  const { interfaces } = TrafficCountersSchema.parse(
    await getJson('/diagnostics/traffic/interface')
  )
  return Object.entries(interfaces).map(([id, counters]) => ({
    id,
    name: counters.name,
    bytesIn: counters['bytes received'],
    bytesOut: counters['bytes transmitted'],
    packetsIn: counters['packets received'],
    packetsOut: counters['packets transmitted'],
    errorsIn: counters['input errors'],
    errorsOut: counters['output errors'],
    collisions: counters.collisions,
  }))
}

/** One announcement of the product feed, its HTML reduced to text. */
export interface Announcement {
  id: string
  title: string
  text: string
  link: string
  /** ms; NaN when the date could not be read (it is shown as sent). */
  time: number
  date: string
}

/** Announcements.js: the firewall's product feed, newest first as it comes. */
export async function loadAnnouncements(): Promise<Announcement[]> {
  // The firewall fetches the feed as it is asked, and takes half a minute to
  // give up when it cannot reach it: longer than a request may usually take.
  const { items } = ProductFeedSchema.parse(
    await getJson('/core/dashboard/product_info_feed', undefined, undefined, { timeout: 60_000 })
  )
  return items.map((item, index) => ({
    id: item.guid || String(index),
    title: item.title,
    // Upstream shows the description's text, not its markup.
    text: htmlText(item.description),
    link: item.link,
    time: Date.parse(item.pubDate),
    date: item.pubDate,
  }))
}

/** Picture.js: the system's picture as a data URL, empty when none is set. */
export async function loadPicture(): Promise<string> {
  const picture = DashboardPictureSchema.parse(await getJson('/core/dashboard/picture'))
  return picture ? `data:${picture.mime};base64,${picture.picture}` : ''
}
