import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { failure } from '@/lib/apiErrors'
import { uniqueNames, useInterfacesStore } from '@/store/interfacesStore'
import { msg, type Message } from '@shared/i18n/message'
import { TopHostsSchema, TrafficCountersSchema } from '@shared/zod/reporting/traffic.dto'

/** Bits per second of one interface, or of one host on it. */
export interface TrafficSample {
  /** When the app got it, in milliseconds. */
  time: number
  interfaceId: string
  /** Only of a host. */
  address?: string
  in: number
  out: number
}

/** Who sends to a host: bits per second, and bytes. */
export interface TalkerPeer {
  address: string
  rate: number
  total: number
}

export interface Talker {
  id: string
  address: string
  hostname: string
  interfaceId: string
  interfaceName: string
  /** Bits per second; 0 when the last measurement did not see the host. */
  in: number
  out: number
  maxIn: number
  maxOut: number
  /** Bytes in all measurements so far. */
  totalIn: number
  totalOut: number
  /** In milliseconds. */
  lastSeen: number
  /** When its interface was last measured, whether the host was seen or not. */
  measuredAt: number
  /** In the last measurement. */
  peers: TalkerPeer[]
}

/** How long measurements are kept for the charts. */
const HISTORY = 60_000
/** How long a host stays in the list after it was last seen; upstream's. */
const TALKER_TTL = 120_000
/** Counters further apart give no useful rate: the page was left or hidden. */
const MAX_GAP = 30

interface Counters {
  time: number
  values: Map<string, { in: number; out: number }>
}

/**
 * Live traffic (OPNsense\Diagnostics\Api\TrafficController). The views poll it
 * while they are open.
 *
 * Upstream's page lists a host once even when it is seen on two interfaces
 * (upstream bug); here it is a row for each.
 */
export const useTrafficStore = defineStore('reporting/traffic', () => {
  const known = useInterfacesStore()
  /** As this API names them; it leaves out disabled and virtual ones. */
  const measured = ref<{ id: string; name: string }[]>([])
  /** With the names, and in the order, that they have everywhere. */
  const interfaces = computed(() => {
    const order = known.list.rows.map(({ id }) => id)
    const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length)
    return uniqueNames(
      measured.value.map(({ id, name }) => ({ id, name: known.byId.get(id)?.name ?? name }))
    ).sort((a, b) => rank(a.id) - rank(b.id))
  })
  const isLoaded = ref(false)
  const error = ref<Message[] | null>(null)
  const topError = ref<Message[] | null>(null)
  /** Why the hosts are not known: their own, or that of the interfaces to measure them on. */
  const hostsError = computed(() => topError.value ?? (isLoaded.value ? null : error.value))
  /** Oldest first. */
  const rates = shallowRef<TrafficSample[]>([])
  const hostRates = shallowRef<TrafficSample[]>([])
  /** The busiest first. */
  const hosts = shallowRef<Omit<Talker, 'interfaceName'>[]>([])
  const talkers = computed(() => {
    const names = new Map(interfaces.value.map(({ id, name }) => [id, name]))
    return hosts.value.map(
      (host): Talker => ({
        ...host,
        interfaceName: names.get(host.interfaceId) ?? host.interfaceId,
      })
    )
  })
  const hostsLoaded = ref(false)
  /** A host was measured since the page was opened, or was still listed then. */
  const wasSeen = ref(false)
  /**
   * No host seen yet; null until the hosts were measured once. Once one was
   * seen the table stays, as a poll may find none for a while.
   */
  const hostsEmpty = computed(() => (hostsLoaded.value ? !wasSeen.value : null))
  /** The page is opened: `hostsEmpty` goes by the hosts listed now, not on an earlier visit. */
  function startVisit() {
    wasSeen.value = hosts.value.length > 0
  }

  let last: Counters | null = null

  const recent = (samples: TrafficSample[], now: number) =>
    samples.filter(({ time }) => now - time < HISTORY)

  async function pollRates(): Promise<void> {
    try {
      const { interfaces: counters, time } = TrafficCountersSchema.parse(
        await getJson('/diagnostics/traffic/interface')
      )
      const now = Date.now()
      const found = Object.entries(counters).map(([id, { name }]) => ({ id, name }))
      // The same list stays the same object, so nothing that shows it is drawn anew.
      if (JSON.stringify(found) !== JSON.stringify(measured.value)) measured.value = found

      const values = new Map(
        Object.entries(counters).map(([id, counter]) => [
          id,
          { in: counter['bytes received'], out: counter['bytes transmitted'] },
        ])
      )
      const elapsed = last ? time - last.time : 0
      const samples: TrafficSample[] = []
      if (last && elapsed > 0 && elapsed < MAX_GAP) {
        for (const [id, value] of values) {
          const before = last.values.get(id)
          // They start over when the interface does.
          if (!before || value.in < before.in || value.out < before.out) continue
          samples.push({
            time: now,
            interfaceId: id,
            in: ((value.in - before.in) * 8) / elapsed,
            out: ((value.out - before.out) * 8) / elapsed,
          })
        }
      }
      rates.value = [...recent(rates.value, now), ...samples]
      // Two polls within the clock's resolution: keep measuring from the first.
      if (!last || elapsed !== 0) last = { time, values }
      isLoaded.value = true
      error.value = null
    } catch (e) {
      error.value = failure(e, msg('reporting.traffic.errors.load'))
    }
  }

  let latest = 0
  /** Measures the hosts on some interfaces, which takes the firewall a few seconds. */
  async function pollHosts(ids: string[]): Promise<void> {
    const call = ++latest
    if (ids.length === 0) {
      // Nothing to measure, so nothing that failed.
      topError.value = null
      return
    }
    try {
      const answer = TopHostsSchema.parse(
        await getJson(
          '/diagnostics/traffic/top/{interfaces}',
          { interfaces: ids.join(',') },
          undefined,
          { timeout: 30_000 }
        )
      )
      if (call !== latest) return
      const now = Date.now()
      const answered = Object.entries(answer).filter(([, { status }]) => status === 'ok')
      const rows = new Map(
        hosts.value
          .filter(({ lastSeen }) => now - lastSeen < TALKER_TTL)
          .map((row) => {
            const isMeasured = answered.some(([id]) => id === row.interfaceId)
            return [
              row.id,
              isMeasured ? { ...row, in: 0, out: 0, measuredAt: now, peers: [] } : row,
            ]
          })
      )
      const samples: TrafficSample[] = []
      for (const [interfaceId, { records }] of answered) {
        for (const host of records) {
          const { address, rate_bits_in: rateIn, rate_bits_out: rateOut } = host
          samples.push({ time: now, interfaceId, address, in: rateIn, out: rateOut })
          const id = `${interfaceId}/${address}`
          const before = rows.get(id)
          rows.set(id, {
            id,
            address,
            hostname: host.rname.replace(/\.$/, ''),
            interfaceId,
            in: rateIn,
            out: rateOut,
            maxIn: Math.max(before?.maxIn ?? 0, rateIn),
            maxOut: Math.max(before?.maxOut ?? 0, rateOut),
            totalIn: (before?.totalIn ?? 0) + host.cumulative_bytes_in,
            totalOut: (before?.totalOut ?? 0) + host.cumulative_bytes_out,
            lastSeen: now,
            measuredAt: now,
            peers: host.details.map((peer) => ({
              address: peer.address,
              rate: peer.rate_bits,
              total: peer.cumulative_bytes,
            })),
          })
        }
      }
      hosts.value = [...rows.values()].sort(
        (a, b) => b.in + b.out - (a.in + a.out) || b.lastSeen - a.lastSeen
      )
      wasSeen.value ||= hosts.value.length > 0
      hostRates.value = [...recent(hostRates.value, now), ...samples]
      hostsLoaded.value = true
      topError.value = null
    } catch (e) {
      if (call !== latest) return
      topError.value = failure(e, msg('reporting.traffic.errors.load_hosts'))
    }
  }

  return {
    interfaces,
    isLoaded,
    error,
    hostsError,
    rates,
    hostRates,
    talkers,
    hostsLoaded,
    hostsEmpty,
    startVisit,
    pollRates,
    pollHosts,
  }
})
