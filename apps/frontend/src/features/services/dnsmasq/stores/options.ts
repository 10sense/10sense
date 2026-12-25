import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { DnsmasqDnsmasqDhcp_optionsItem } from '@shared/api/generated/rules/dnsmasq'
import { msg } from '@shared/i18n/message'
import { OptionSearchSchema, type OptionSearchRow } from '@shared/zod/services/dnsmasq.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices } from '@/store/slices'
import { optionModel } from '../models'
import { useDnsmasqServiceStore } from './service'

export interface DhcpOption {
  id: string
  description: string
  /** "set": sent to clients; "match": tags the clients that send it. */
  type: 'set' | 'match'
  /** The option's name and code, e.g. "dns-server [6]": DHCPv4's, else DHCPv6's. */
  option: string
  /** The interface's name; empty for any. */
  interface: string
  /** The tags a "set" option needs, or the tag a "match" option sets. */
  tags: string[]
  value: string
  /** What "Tags & Interfaces" matches it by. */
  filterKeys: string[]
}

const listOf = (csv: string) =>
  csv
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)

function toOption(row: OptionSearchRow): DhcpOption {
  const type = row.type === 'match' ? 'match' : 'set'
  return {
    id: row.uuid,
    description: row.description,
    type,
    option: row['%option'] || row['%option6'] || row.option || row.option6,
    interface: row['%interface'] ?? '',
    tags: listOf((type === 'match' ? row['%set_tag'] : row['%tag']) ?? ''),
    value: row.value,
    filterKeys: [row.interface, ...listOf(row.tag), row.set_tag].filter(Boolean),
  }
}

/** An option by its description, else its value. */
export const optionName = (form: ModelValues) => String(form.description || form.value || '')

/** DHCP options (`*Option`): options sent to clients, or matched to tag them. */
export const useDnsmasqOptionsStore = defineStore('services/dnsmasq/options', () =>
  recordSlices<DhcpOption>({
    apply: () => useDnsmasqServiceStore().apply,
    list: {
      loadFailed: msg('services.dnsmasq.options.errors.load'),
      async fetch() {
        const { rows } = OptionSearchSchema.parse(
          await postSearch('/dnsmasq/settings/search_option')
        )
        return rows.map(toOption)
      },
    },
    editor: {
      fields: schemaFields(optionModel),
      verify: modelCheck({ module: 'dnsmasq', controller: 'settings', path: 'dhcp_options' }),
      rules: DnsmasqDnsmasqDhcp_optionsItem,
      node: 'option',
      get: (id) =>
        id
          ? getJson('/dnsmasq/settings/get_option/{uuid}', { uuid: id })
          : getJson('/dnsmasq/settings/get_option'),
      set: (id, body) =>
        id
          ? postJson('/dnsmasq/settings/set_option/{uuid}', body, { uuid: id })
          : postJson('/dnsmasq/settings/add_option', body),
      errors: {
        load: msg('services.dnsmasq.options.errors.load_one'),
        save: msg('services.dnsmasq.options.errors.save'),
        rejected: msg('services.dnsmasq.options.errors.rejected'),
      },
      notify: {
        created: 'services.dnsmasq.options.notify.created',
        saved: 'services.dnsmasq.options.notify.saved',
      },
      describe: optionName,
    },
    remove: (uuid) => postJson('/dnsmasq/settings/del_option/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.dnsmasq.options.errors.remove', { name }),
    removed: (name) => msg('services.dnsmasq.options.notify.removed', { name }),
  })
)
