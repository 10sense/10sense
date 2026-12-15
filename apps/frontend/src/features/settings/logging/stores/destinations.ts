import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { schemaFields } from '@/lib/modelSchema'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema, selectedOf } from '@shared/zod/common.dto'
import {
  DestinationItemSchema,
  DestinationSearchSchema,
  type DestinationSearchRow,
} from '@shared/zod/settings/logging/destinations.dto'
import { destinationModel } from '../models'
import { useSyslogServiceStore } from './service'

// Upstream notes:
// - The model's default transport is "udp", which is not one of its options:
//   get_destination selects none for a new destination.
// - Two facilities, `auth` and `authpriv`, have the same label.

export interface Destination {
  id: string
  description: string
  /** Display text, e.g. "UDP(4)". */
  transport: string
  hostname: string
  port: string
}

/** How a destination is named: its description is optional. */
export function destinationLabel({
  description,
  hostname,
}: Pick<Destination, 'description' | 'hostname'>): string {
  return description || hostname
}

function toDestination(row: DestinationSearchRow): Destination {
  const { uuid: id, description, hostname, port } = row
  return { id, description, transport: row['%transport'] ?? row.transport, hostname, port }
}

/**
 * `get_destination`; for a new one, with the first transport chosen: the
 * model's default, "udp", is not one of its options.
 */
async function readDestination(id?: string) {
  const response = DestinationItemSchema.parse(
    id
      ? await getJson('/syslog/settings/get_destination/{uuid}', { uuid: id })
      : await getJson('/syslog/settings/get_destination')
  )
  if (id) return response
  const { transport } = response.destination
  const [first] = Object.entries(transport)
  if (!first || selectedOf(transport)) return response
  return {
    destination: {
      ...response.destination,
      transport: { ...transport, [first[0]]: { ...first[1], selected: 1 } },
    },
  }
}

/** Remote destinations of the logs (OPNsense\Syslog\Api\SettingsController, `*Destination`). */
export const useSyslogDestinationsStore = defineStore('settings/logging/destinations', () => {
  const service = useSyslogServiceStore()

  const list = listSlice<Destination>({
    loadFailed: msg('settings.logging.remote.errors.load'),
    async fetch() {
      const { rows } = DestinationSearchSchema.parse(
        await postSearch('/syslog/settings/search_destinations')
      )
      return rows.map(toDestination)
    },
  })

  async function changed() {
    service.apply.mark()
    await list.load()
  }

  const editor = modelEditorSlice({
    fields: schemaFields(destinationModel),
    verify: modelCheck({
      module: 'syslog',
      controller: 'settings',
      path: 'destinations.destination',
    }),
    node: 'destination',
    get: readDestination,
    set(id, body, _form, _saved, choices) {
      // Without options, configd could not list the applications: what is chosen is unknown, and ''
      // would choose all of them.
      if (!choices?.program?.length) delete (body.destination as Record<string, unknown>).program
      return id
        ? postJson('/syslog/settings/set_destination/{uuid}', body, { uuid: id })
        : postJson('/syslog/settings/add_destination', body)
    },
    errors: {
      load: msg('settings.logging.remote.errors.load_one'),
      save: msg('settings.logging.remote.errors.save'),
      rejected: msg('settings.logging.remote.errors.rejected'),
    },
    notify: {
      created: 'settings.logging.remote.notify.created',
      saved: 'settings.logging.remote.notify.saved',
    },
    describe: (form) =>
      destinationLabel({
        description: String(form.description ?? ''),
        hostname: String(form.hostname ?? ''),
      }),
    onSaved: changed,
  })

  /** `name` is for the messages. */
  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('settings.logging.remote.errors.remove', { name }),
    done: (_, name) => msg('settings.logging.remote.notify.removed', { name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/syslog/settings/del_destination/{uuid}', {}, { uuid })
      )
      // Refused, and the answer gives no reason.
      if (result !== 'deleted') return []
      await changed()
    },
  })

  return { list, editor, removal }
})
