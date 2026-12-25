import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { DnsmasqDnsmasqDomainoverridesItem } from '@shared/api/generated/rules/dnsmasq'
import { msg } from '@shared/i18n/message'
import { DomainSearchSchema, type DomainSearchRow } from '@shared/zod/services/dnsmasq.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices } from '@/store/slices'
import { domainModel } from '../models'
import { useDnsmasqServiceStore } from './service'

export interface Domain {
  id: string
  /** The order in which they are sent to the servers. */
  sequence: number
  domain: string
  /** The server that answers for it; empty to answer nothing. */
  ip: string
  port: string
  /** The firewall alias resolved addresses are added to. */
  alias: string
  description: string
}

function toDomain(row: DomainSearchRow): Domain {
  return {
    id: row.uuid,
    sequence: Number(row.sequence) || 0,
    domain: row.domain,
    ip: row.ip,
    port: row.port,
    alias: row['%ipset'] ?? '',
    description: row.descr,
  }
}

export const domainName = (form: ModelValues) => String(form.domain ?? '')

/** Domain overrides (`*Domain`): the servers that answer for a domain. */
export const useDnsmasqDomainsStore = defineStore('services/dnsmasq/domains', () =>
  recordSlices<Domain>({
    apply: () => useDnsmasqServiceStore().apply,
    list: {
      loadFailed: msg('services.dnsmasq.domains.errors.load'),
      async fetch() {
        const { rows } = DomainSearchSchema.parse(
          await postSearch('/dnsmasq/settings/search_domain')
        )
        return rows.map(toDomain).sort((a, b) => a.sequence - b.sequence)
      },
    },
    editor: {
      fields: schemaFields(domainModel),
      verify: modelCheck({ module: 'dnsmasq', controller: 'settings', path: 'domainoverrides' }),
      rules: DnsmasqDnsmasqDomainoverridesItem,
      node: 'domainoverride',
      get: (id) =>
        id
          ? getJson('/dnsmasq/settings/get_domain/{uuid}', { uuid: id })
          : getJson('/dnsmasq/settings/get_domain'),
      set: (id, body) =>
        id
          ? postJson('/dnsmasq/settings/set_domain/{uuid}', body, { uuid: id })
          : postJson('/dnsmasq/settings/add_domain', body),
      errors: {
        load: msg('services.dnsmasq.domains.errors.load_one'),
        save: msg('services.dnsmasq.domains.errors.save'),
        rejected: msg('services.dnsmasq.domains.errors.rejected'),
      },
      notify: {
        created: 'services.dnsmasq.domains.notify.created',
        saved: 'services.dnsmasq.domains.notify.saved',
      },
      describe: domainName,
    },
    remove: (uuid) => postJson('/dnsmasq/settings/del_domain/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.dnsmasq.domains.errors.remove', { name }),
    removed: (name) => msg('services.dnsmasq.domains.notify.removed', { name }),
  })
)
