import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { dataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import {
  InsightInterfacesSchema,
  InsightMetadataSchema,
  InsightTopSchema,
  ReverseLookupSchema,
  type InsightTopRecord,
} from '@shared/zod/reporting/insight.dto'
import { NetflowEnabledSchema } from '@shared/zod/reporting/netflow.dto'

export interface InsightSource {
  /** The firewall collects NetFlow data itself: without that, there is nothing to show. */
  isCollecting: boolean
  interfaces: { device: string; name: string }[]
  /** What can be exported, with its resolutions in seconds. */
  collections: { name: string; resolutions: number[] }[]
}

/** What Insight can show (NetworkinsightController). All of its tabs need it. */
export const useInsightStore = defineStore('reporting/insight', () => {
  const source = dataSlice<InsightSource>({
    loadFailed: msg('reporting.insight.errors.load'),
    async fetch() {
      // All at once: one round trip rather than two, though the rest is of no use when it is off.
      const [{ local }, names, metadata] = await Promise.all([
        getJson('/diagnostics/netflow/is_enabled').then((data) => NetflowEnabledSchema.parse(data)),
        getJson('/diagnostics/networkinsight/get_interfaces').then((data) =>
          InsightInterfacesSchema.parse(data)
        ),
        getJson('/diagnostics/networkinsight/get_metadata').then((data) =>
          InsightMetadataSchema.parse(data)
        ),
      ])
      if (local === 0) return { isCollecting: false, interfaces: [], collections: [] }
      return {
        isCollecting: true,
        interfaces: Object.entries(names).map(([device, name]) => ({ device, name })),
        collections: Object.entries(metadata.aggregators).map(([name, { resolutions }]) => ({
          name,
          resolutions,
        })),
      }
    },
  })
  /** The devices with data in a time range (in seconds). "0" is for flows without an interface. */
  const active = dataSlice<string[], [from: number, to: number]>({
    loadFailed: msg('reporting.insight.errors.load'),
    async fetch(from, to) {
      const records = await fetchTop({
        provider: 'FlowInterfaceTotals',
        from,
        to,
        fields: ['if'],
        measure: 'octets',
        max: 1000,
      })
      return records.filter(({ total }) => total > 0).map((record) => record.if)
    },
  })

  return { source, active }
})

export interface TopQuery {
  provider: string
  /** In seconds. */
  from: number
  to: number
  fields: string[]
  measure: 'octets' | 'packets'
  max: number
  filters?: Record<string, string>
}

/**
 * A ranking (`top`). What is beyond `max` is summed up in one more record, whose
 * fields are ''.
 */
export async function fetchTop(query: TopQuery): Promise<InsightTopRecord[]> {
  // Upstream puts them on a command line, separated by commas.
  const filters = Object.entries(query.filters ?? {})
    .map(([field, value]) => [field, value.replace(/[^\w.:-]/g, '')] as const)
    .filter(([, value]) => value)
  return InsightTopSchema.parse(
    await getJson(
      '/diagnostics/networkinsight/top/{provider}/{from_date}/{to_date}/{field}/{measure}/{max_hits}',
      {
        provider: query.provider,
        from_date: String(query.from),
        to_date: String(query.to),
        field: query.fields.join(','),
        measure: query.measure,
        max_hits: String(query.max),
      },
      filters.length
        ? {
            filter_field: filters.map(([field]) => field).join(','),
            filter_value: filters.map(([, value]) => value).join(','),
          }
        : undefined,
      { timeout: 60_000 }
    )
  )
}

/** The names of those addresses that have one. */
export async function lookUpNames(addresses: string[]): Promise<Map<string, string>> {
  if (addresses.length === 0) return new Map()
  const found = ReverseLookupSchema.parse(
    await getJson(
      '/diagnostics/dns/reverse_lookup',
      undefined,
      Object.fromEntries(addresses.map((address, i) => [`address[${i}]`, address])),
      // The firewall asks for them one after the other.
      { timeout: 60_000 }
    )
  )
  return new Map(
    Object.entries(found ?? {}).filter(
      (entry): entry is [string, string] => entry[1] !== false && entry[0] !== entry[1]
    )
  )
}
