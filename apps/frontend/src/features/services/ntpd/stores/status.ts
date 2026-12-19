import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { GpsSchema, MetaSchema, PeerSearchSchema } from '@shared/zod/services/ntpd.dto'
import { gpsInfo, type GpsInfo, type NtpMeta, type Peer } from '../models'

export interface PeerReport {
  peers: Peer[]
  meta: NtpMeta
}

/**
 * What ntpd reports (OPNsense\Ntpd\Api\ServiceController, upstream's Status
 * page): its peers, with what their columns and status symbols mean, and the
 * GPS clock's last fix. They need no plugin.
 */
export const useNtpdStatusStore = defineStore('services/ntpd/status', () => {
  // What the columns and symbols mean does not change: asked once, not at every poll.
  let legend: NtpMeta | undefined
  async function loadMeta(): Promise<NtpMeta> {
    const { key, symbols } = MetaSchema.parse(await getJson('/ntpd/service/meta'))
    return {
      key,
      status: Object.fromEntries(
        Object.entries(symbols.status).map(([symbol, { status, descr }]) => [
          symbol,
          { name: status, description: descr },
        ])
      ),
      connectionType: symbols.connection_type,
    }
  }

  const report = dataSlice<PeerReport>({
    loadFailed: msg('services.network_time.status.errors.load'),
    async fetch() {
      const [peers, meta] = await Promise.all([
        getJson('/ntpd/service/status'),
        legend ?? loadMeta(),
      ])
      legend = meta
      return { peers: PeerSearchSchema.parse(peers).rows, meta }
    },
  })

  const rows = computed(() => report.data?.peers ?? [])
  /** null until the first answer. */
  const empty = computed(() => (report.data ? rows.value.length === 0 : null))
  /** The status symbol's name, e.g. "Active Peer" for "*". */
  const statusName = (peer: Peer) => report.data?.meta.status[peer.status]?.name ?? ''

  /** The GPS clock's fix; null until the first answer, and without a valid fix. */
  const gps = dataSlice<{ info: GpsInfo | null }>({
    loadFailed: msg('services.network_time.gps_status.errors.load'),
    async fetch() {
      return { info: gpsInfo(GpsSchema.parse(await getJson('/ntpd/service/gps')).gps) }
    },
  })

  return { report, rows, empty, statusName, gps }
})
