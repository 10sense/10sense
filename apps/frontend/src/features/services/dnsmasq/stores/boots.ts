import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { DnsmasqDnsmasqDhcp_bootItem } from '@shared/api/generated/rules/dnsmasq'
import { msg } from '@shared/i18n/message'
import { BootSearchSchema, type BootSearchRow } from '@shared/zod/services/dnsmasq.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices } from '@/store/slices'
import { bootModel } from '../models'
import { useDnsmasqServiceStore } from './service'

export interface Boot {
  id: string
  description: string
  /** The interface's name; empty for any. */
  interface: string
  tags: string[]
  filename: string
  servername: string
  address: string
  /** What "Tags & Interfaces" matches it by. */
  filterKeys: string[]
}

const listOf = (csv: string) =>
  csv
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)

function toBoot(row: BootSearchRow): Boot {
  return {
    id: row.uuid,
    description: row.description,
    interface: row['%interface'] ?? '',
    tags: listOf(row['%tag'] ?? ''),
    filename: row.filename,
    servername: row.servername,
    address: row.address,
    filterKeys: [row.interface, ...listOf(row.tag)].filter(Boolean),
  }
}

/** A boot option by its description, else its filename. */
export const bootName = (form: ModelValues) => String(form.description || form.filename || '')

/** DHCP boot options (`*Boot`): what network-booting clients load, and from where. */
export const useDnsmasqBootsStore = defineStore('services/dnsmasq/boots', () =>
  recordSlices<Boot>({
    apply: () => useDnsmasqServiceStore().apply,
    list: {
      loadFailed: msg('services.dnsmasq.boots.errors.load'),
      async fetch() {
        const { rows } = BootSearchSchema.parse(await postSearch('/dnsmasq/settings/search_boot'))
        return rows.map(toBoot)
      },
    },
    editor: {
      fields: schemaFields(bootModel),
      verify: modelCheck({ module: 'dnsmasq', controller: 'settings', path: 'dhcp_boot' }),
      rules: DnsmasqDnsmasqDhcp_bootItem,
      node: 'boot',
      get: (id) =>
        id
          ? getJson('/dnsmasq/settings/get_boot/{uuid}', { uuid: id })
          : getJson('/dnsmasq/settings/get_boot'),
      set: (id, body) =>
        id
          ? postJson('/dnsmasq/settings/set_boot/{uuid}', body, { uuid: id })
          : postJson('/dnsmasq/settings/add_boot', body),
      errors: {
        load: msg('services.dnsmasq.boots.errors.load_one'),
        save: msg('services.dnsmasq.boots.errors.save'),
        rejected: msg('services.dnsmasq.boots.errors.rejected'),
      },
      notify: {
        created: 'services.dnsmasq.boots.notify.created',
        saved: 'services.dnsmasq.boots.notify.saved',
      },
      describe: bootName,
    },
    remove: (uuid) => postJson('/dnsmasq/settings/del_boot/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.dnsmasq.boots.errors.remove', { name }),
    removed: (name) => msg('services.dnsmasq.boots.notify.removed', { name }),
  })
)
