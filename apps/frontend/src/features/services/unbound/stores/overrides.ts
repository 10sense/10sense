import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { csvSlices, modelCheck, recordSlices } from '@/store/slices'
import { UnboundUnboundHostsHostItem } from '@shared/api/generated/rules/unbound'
import { msg } from '@shared/i18n/message'
import {
  HostOverrideSearchSchema,
  type HostAliasRow,
  type HostOverrideSearchRow,
} from '@shared/zod/services/unbound.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { hostModel } from '../models'
import { useUnboundServiceStore } from './service'

export interface HostOverride {
  id: string
  enabled: boolean
  hostname: string
  domain: string
  /** The record type: A, AAAA, MX or TXT. */
  type: string
  /** What the name resolves to: the address, the mail host or the text. */
  value: string
  /** The MX priority, for MX records. */
  priority: string
  ttl: string
  description: string
  /** Other names that answer with this record. */
  aliases: HostAlias[]
}

/** Another name of a host override: it answers with the override's record. */
export interface HostAlias {
  id: string
  /** The override's id. */
  host: string
  enabled: boolean
  /** As saved: empty takes the override's. */
  hostname: string
  domain: string
  /** The name it answers to, with the override's host or domain where its own are empty. */
  name: string
  description: string
}

/** The name of a host, or of a domain when the host is empty. */
export function fqdn({ hostname, domain }: { hostname: string; domain: string }): string {
  return hostname ? `${hostname}.${domain}` : domain
}

// As unbound.inc writes them: an empty host or domain is the override's.
function toAlias(row: HostAliasRow, parent: HostOverrideSearchRow): HostAlias {
  const { uuid: id, hostname, domain, description } = row
  return {
    id,
    host: parent.uuid,
    enabled: row.enabled === '1',
    hostname,
    domain,
    name: fqdn({ hostname: hostname || parent.hostname, domain: domain || parent.domain }),
    description,
  }
}

function toOverride(row: HostOverrideSearchRow): HostOverride {
  const { uuid: id, hostname, domain, rr: type, ttl, description } = row
  const value = type === 'MX' ? row.mx : type === 'TXT' ? row.txtdata : row.server
  return {
    id,
    enabled: row.enabled === '1',
    hostname,
    domain,
    type,
    value,
    priority: type === 'MX' ? row.mxprio : '',
    ttl,
    description,
    aliases: (row._children ?? []).map((alias) => toAlias(alias, row)),
  }
}

const name = (form: ModelValues) =>
  fqdn({ hostname: String(form.hostname ?? ''), domain: String(form.domain ?? '') })

/** Host overrides and, nested, their aliases (SettingsController, `*HostOverride`). */
export const useUnboundOverridesStore = defineStore('services/unbound/overrides', () => {
  const service = useUnboundServiceStore()

  const { list, editor, removal } = recordSlices<HostOverride>({
    apply: () => service.apply,
    list: {
      loadFailed: msg('services.unbound.overrides.errors.load'),
      async fetch() {
        const { rows } = HostOverrideSearchSchema.parse(
          await postSearch('/unbound/settings/search_host_override')
        )
        return rows.map(toOverride)
      },
    },
    editor: {
      fields: schemaFields(hostModel),
      node: 'host',
      get: (id) =>
        id
          ? getJson('/unbound/settings/get_host_override/{uuid}', { uuid: id })
          : getJson('/unbound/settings/get_host_override'),
      set: (id, body) =>
        id
          ? postJson('/unbound/settings/set_host_override/{uuid}', body, { uuid: id })
          : postJson('/unbound/settings/add_host_override', body),
      verify: modelCheck({ module: 'unbound', controller: 'settings', path: 'hosts.host' }),
      rules: UnboundUnboundHostsHostItem,
      errors: {
        load: msg('services.unbound.overrides.errors.load_one'),
        save: msg('services.unbound.overrides.errors.save'),
        rejected: msg('services.unbound.overrides.errors.rejected'),
      },
      notify: {
        created: 'services.unbound.overrides.notify.created',
        saved: 'services.unbound.overrides.notify.saved',
      },
      describe: name,
      // Upstream leaves the TTL empty (Unbound's default then applies); an hour
      // is what most records want, and the user sees it.
      initial: (form) => ({ ...form, ttl: form.ttl || '3600' }),
    },
    // Removes the override and its aliases.
    remove: (uuid) => postJson('/unbound/settings/del_host_override/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.unbound.overrides.errors.remove', { name }),
    removed: (name) => msg('services.unbound.overrides.notify.removed', { name }),
  })

  /** The overrides as CSV. An import adds and updates them, as exported (keyed by `@uuid`). */
  const { exportCsv, importCsv } = csvSlices({
    download: '/unbound/settings/download_host_overrides',
    upload: '/unbound/settings/upload_host_overrides',
    fallbackName: 'unbound_host_overrides.csv',
    exportFailed: msg('services.unbound.overrides.errors.export'),
    importFailed: msg('services.unbound.overrides.errors.import'),
    rowError: (row, message) =>
      msg('services.unbound.overrides.import.row_error', { row, message }),
    imported: (counts) => msg('services.unbound.overrides.notify.imported', counts),
    reload: () => list.load(),
    apply: service.apply,
  })

  return { list, editor, removal, exportCsv, importCsv }
})
