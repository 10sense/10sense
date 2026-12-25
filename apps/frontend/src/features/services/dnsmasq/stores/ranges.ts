import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { DnsmasqDnsmasqDhcp_rangesItem } from '@shared/api/generated/rules/dnsmasq'
import { msg } from '@shared/i18n/message'
import { RangeSearchSchema, type RangeSearchRow } from '@shared/zod/services/dnsmasq.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices } from '@/store/slices'
import { rangeModel } from '../models'
import { useDnsmasqServiceStore } from './service'

export interface Range {
  id: string
  description: string
  /** The interface's name, e.g. "LAN"; empty for any. */
  interface: string
  /** The tag it sets on its clients; empty for none. */
  tag: string
  start: string
  /** Empty for a range a constructor builds from the start alone. */
  end: string
  /** What "Tags & Interfaces" matches it by. */
  filterKeys: string[]
}

function toRange(row: RangeSearchRow): Range {
  return {
    id: row.uuid,
    description: row.description,
    interface: row['%interface'] ?? '',
    tag: row['%set_tag'] ?? '',
    start: row.start_addr,
    end: row.end_addr,
    filterKeys: [row.interface, row.set_tag].filter(Boolean),
  }
}

/** A range by its description, else its start address. */
export const rangeName = (form: ModelValues) => String(form.description || form.start_addr || '')

/** DHCP ranges (`*Range`): the addresses handed out, for DHCPv4, DHCPv6 and RA. */
export const useDnsmasqRangesStore = defineStore('services/dnsmasq/ranges', () =>
  recordSlices<Range>({
    apply: () => useDnsmasqServiceStore().apply,
    list: {
      loadFailed: msg('services.dnsmasq.ranges.errors.load'),
      async fetch() {
        const { rows } = RangeSearchSchema.parse(await postSearch('/dnsmasq/settings/search_range'))
        return rows.map(toRange)
      },
    },
    editor: {
      fields: schemaFields(rangeModel),
      verify: modelCheck({ module: 'dnsmasq', controller: 'settings', path: 'dhcp_ranges' }),
      rules: DnsmasqDnsmasqDhcp_rangesItem,
      node: 'range',
      get: (id) =>
        id
          ? getJson('/dnsmasq/settings/get_range/{uuid}', { uuid: id })
          : getJson('/dnsmasq/settings/get_range'),
      set: (id, body) =>
        id
          ? postJson('/dnsmasq/settings/set_range/{uuid}', body, { uuid: id })
          : postJson('/dnsmasq/settings/add_range', body),
      errors: {
        load: msg('services.dnsmasq.ranges.errors.load_one'),
        save: msg('services.dnsmasq.ranges.errors.save'),
        rejected: msg('services.dnsmasq.ranges.errors.rejected'),
      },
      notify: {
        created: 'services.dnsmasq.ranges.notify.created',
        saved: 'services.dnsmasq.ranges.notify.saved',
      },
      describe: rangeName,
    },
    remove: (uuid) => postJson('/dnsmasq/settings/del_range/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.dnsmasq.ranges.errors.remove', { name }),
    removed: (name) => msg('services.dnsmasq.ranges.notify.removed', { name }),
  })
)
