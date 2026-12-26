import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { downloadFailure, downloadFile } from '@/lib/download'
import { actionSlice, modelCheck, notifyDone, recordSlices } from '@/store/slices'
import { DnsmasqDnsmasqHostsItem } from '@shared/api/generated/rules/dnsmasq'
import { msg } from '@shared/i18n/message'
import { CsvImportResultSchema } from '@shared/zod/common.dto'
import { HostSearchSchema, type HostSearchRow } from '@shared/zod/services/dnsmasq.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { hostModel } from '../models'
import { useDnsmasqServiceStore } from './service'

export interface Host {
  id: string
  host: string
  domain: string
  /** host.domain, or the host alone. */
  fqdn: string
  ips: string[]
  macs: string[]
  clientId: string
  /** The uuid of the tag it sets, and the tag. */
  tagId: string
  tag: string
  description: string
  /** What "Tags & Interfaces" matches it by. */
  filterKeys: string[]
}

const listOf = (csv: string) =>
  csv
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)

const fqdnOf = (host: string, domain: string) => (host && domain ? `${host}.${domain}` : host)

function toHost(row: HostSearchRow): Host {
  return {
    id: row.uuid,
    host: row.host,
    domain: row.domain,
    fqdn: fqdnOf(row.host, row.domain),
    ips: listOf(row.ip),
    macs: listOf(row.hwaddr),
    clientId: row.client_id,
    tagId: row.set_tag,
    tag: row['%set_tag'] ?? '',
    description: row.descr,
    filterKeys: row.set_tag ? [row.set_tag] : [],
  }
}

/** The values a new host starts with, as a lease's "Add reservation" gives them. */
export interface HostPrefill {
  host?: string
  ip?: string[]
  client_id?: string
  hwaddr?: string[]
}

/** A host by its FQDN, else its first address. */
export const hostName = (form: ModelValues) =>
  fqdnOf(String(form.host ?? ''), String(form.domain ?? '')) ||
  String([form.ip, form.hwaddr].flat().filter(Boolean)[0] ?? '')

/**
 * Hosts (`*Host`): host overrides for DNS, and DHCP reservations when they
 * match a client by MAC address or client identifier. With CSV import and
 * export, in Kea's columns.
 */
export const useDnsmasqHostsStore = defineStore('services/dnsmasq/hosts', () => {
  const service = useDnsmasqServiceStore()
  /** What the next new host starts with. */
  const prefill = ref<HostPrefill | null>(null)

  const { list, editor, removal } = recordSlices<Host>({
    apply: () => service.apply,
    list: {
      loadFailed: msg('services.dnsmasq.hosts.errors.load'),
      async fetch() {
        const { rows } = HostSearchSchema.parse(await postSearch('/dnsmasq/settings/search_host'))
        return rows.map(toHost)
      },
    },
    editor: {
      fields: schemaFields(hostModel),
      verify: modelCheck({ module: 'dnsmasq', controller: 'settings', path: 'hosts' }),
      rules: DnsmasqDnsmasqHostsItem,
      node: 'host',
      get: (id) =>
        id
          ? getJson('/dnsmasq/settings/get_host/{uuid}', { uuid: id })
          : getJson('/dnsmasq/settings/get_host'),
      set: (id, body) =>
        id
          ? postJson('/dnsmasq/settings/set_host/{uuid}', body, { uuid: id })
          : postJson('/dnsmasq/settings/add_host', body),
      errors: {
        load: msg('services.dnsmasq.hosts.errors.load_one'),
        save: msg('services.dnsmasq.hosts.errors.save'),
        rejected: msg('services.dnsmasq.hosts.errors.rejected'),
      },
      notify: {
        created: 'services.dnsmasq.hosts.notify.created',
        saved: 'services.dnsmasq.hosts.notify.saved',
      },
      describe: hostName,
      initial: (form) => ({ ...form, ...prefill.value }),
      seeded: () => Object.keys(prefill.value ?? {}).length > 0,
    },
    remove: (uuid) => postJson('/dnsmasq/settings/del_host/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.dnsmasq.hosts.errors.remove', { name }),
    removed: (name) => msg('services.dnsmasq.hosts.notify.removed', { name }),
  })

  /** Downloads the hosts as CSV. */
  const exportCsv = actionSlice<[]>({
    failed: msg('services.dnsmasq.hosts.errors.export'),
    failure: downloadFailure,
    async run() {
      await downloadFile('/dnsmasq/settings/download_hosts', undefined, {
        fallbackName: 'dnsmasq_hosts.csv',
      })
    },
  })

  /**
   * Adds hosts from CSV, as exported here or by Kea (`ip_address`,
   * `hw_address`, `hostname`, `description`). The firewall saves the rows it
   * accepts and names the others.
   */
  const importCsv = actionSlice<[payload: string]>({
    failed: msg('services.dnsmasq.hosts.errors.import'),
    async run(payload) {
      const result = CsvImportResultSchema.parse(
        await postJson('/dnsmasq/settings/upload_hosts', { payload })
      )
      const changed = result.inserted + result.updated > 0
      if (changed) await list.load()
      const rejected = result.validations.map(({ sequence, message }) =>
        msg('services.dnsmasq.hosts.import.row_error', { row: Number(sequence) + 1, message })
      )
      // What was imported is pending, also when some rows were refused.
      if (rejected.length > 0) {
        if (changed) service.apply.mark()
        return rejected
      }
      notifyDone(
        {
          severity: 'success',
          message: msg('services.dnsmasq.hosts.notify.imported', {
            inserted: result.inserted,
            updated: result.updated,
          }),
        },
        service.apply
      )
    },
  })

  return { list, prefill, editor, removal, exportCsv, importCsv }
})
