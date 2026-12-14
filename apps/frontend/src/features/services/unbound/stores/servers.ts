import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import type { ModelValues } from '@/lib/modelForm'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { ServerSearchSchema, type ServerSearchRow } from '@shared/zod/services/unbound.dto'
import { schemaFields } from '@/lib/modelSchema'
import { serverModel } from '../models'
import { useUnboundServiceStore } from './service'

/** A server to forward queries to, plainly or over TLS. */
export interface Server {
  id: string
  enabled: boolean
  /** Over TLS (upstream's type "dot"), else plain forwarding. */
  tls: boolean
  /** Empty for all domains. */
  domain: string
  server: string
  port: string
  description: string
}

const toServer =
  (tls: boolean) =>
  (row: ServerSearchRow): Server => {
    const { uuid: id, domain, server, port, description } = row
    return { id, enabled: row.enabled === '1', tls, domain, server, port, description }
  }

/** How a server is named: its address and, where one is set, port. */
export function serverName({ server, port }: { server: string; port: string }): string {
  return port ? `${server}:${port}` : server
}

export const serverFormName = (form: ModelValues) =>
  serverName({ server: String(form.server ?? ''), port: String(form.port ?? '') })

/** The port Unbound uses without one: 853 over TLS, else 53. */
export const defaultPort = (tls: boolean) => (tls ? '853' : '53')

/**
 * Query forwarding servers, plain and DNS over TLS, as one list
 * (SettingsController `*Forward` and `*Dot`). Upstream keeps both in `dots.dot`;
 * its `*Dot` endpoints call the `*Forward` ones with the type set to "dot". The
 * search filters by that type, so the list is two searches; `set_dot` and
 * `set_forward` write the type, so saving with the other one changes it.
 */
export const useUnboundServersStore = defineStore('services/unbound/servers', () => {
  const service = useUnboundServiceStore()

  /** DNS over TLS first: for the same domain, it is the one Unbound uses. */
  const list = listSlice<Server>({
    loadFailed: msg('services.unbound.servers.errors.load'),
    async fetch() {
      const [dot, forward] = await Promise.all([
        postSearch('/unbound/settings/search_dot'),
        postSearch('/unbound/settings/search_forward'),
      ])
      return [
        ...ServerSearchSchema.parse(dot).rows.map(toServer(true)),
        ...ServerSearchSchema.parse(forward).rows.map(toServer(false)),
      ]
    },
  })

  async function changed() {
    service.apply.mark()
    await list.load()
  }

  const editor = modelEditorSlice({
    fields: schemaFields(serverModel),
    node: 'dot',
    // get reads any record, whatever its type.
    get: (id) =>
      id
        ? getJson('/unbound/settings/get_forward/{uuid}', { uuid: id })
        : getJson('/unbound/settings/get_forward'),
    // A new record's type defaults to "dot" upstream; plain forwarding is the common case.
    initial: (form) => ({ ...form, type: false, port: defaultPort(false) }),
    set(id, body, form) {
      if (form.type === true) {
        return id
          ? postJson('/unbound/settings/set_dot/{uuid}', body, { uuid: id })
          : postJson('/unbound/settings/add_dot', body)
      }
      return id
        ? postJson('/unbound/settings/set_forward/{uuid}', body, { uuid: id })
        : postJson('/unbound/settings/add_forward', body)
    },
    verify: modelCheck({ module: 'unbound', controller: 'settings', path: 'dots.dot' }),
    errors: {
      load: msg('services.unbound.servers.errors.load_one'),
      save: msg('services.unbound.servers.errors.save'),
      rejected: msg('services.unbound.servers.errors.rejected'),
    },
    notify: {
      created: 'services.unbound.servers.notify.created',
      saved: 'services.unbound.servers.notify.saved',
    },
    describe: serverFormName,
    onSaved: changed,
  })

  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('services.unbound.servers.errors.remove', { name }),
    done: (_, name) => msg('services.unbound.servers.notify.removed', { name }),
    async run(uuid) {
      const response = await postJson('/unbound/settings/del_forward/{uuid}', {}, { uuid })
      if (SaveResultSchema.parse(response).result !== 'deleted') return []
      await changed()
    },
  })

  return { list, editor, removal }
})
