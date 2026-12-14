import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, editorSlice, listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import {
  optionsOf,
  SaveResultSchema,
  selectedListOf,
  selectedOf,
  type Option,
} from '@shared/zod/common.dto'
import {
  DestinationItemSchema,
  DestinationSearchSchema,
  type DestinationSearchRow,
} from '@shared/zod/settings/logging/destinations.dto'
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

/** The fields of the drawer, and no others: see `editorSlice`. */
export interface DestinationForm {
  enabled: boolean
  transport: string
  hostname: string
  port: string
  /** '' for none. */
  certificate: string
  rfc5424: boolean
  /** Absent when the firewall's release does not have it. */
  suppress?: boolean
  description: string
  /** What to send; everything when empty. */
  program: string[]
  level: string[]
  facility: string[]
}

type OptionField = 'transport' | 'certificate' | 'program' | 'level' | 'facility'

export interface DestinationDetail {
  /** null for a new one. */
  id: string | null
  form: DestinationForm
  options: Record<OptionField, Option[]>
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

async function readDestination(id?: string): Promise<DestinationDetail> {
  const { destination } = DestinationItemSchema.parse(
    id
      ? await getJson('/syslog/settings/get_destination/{uuid}', { uuid: id })
      : await getJson('/syslog/settings/get_destination')
  )
  const { hostname, port, description } = destination
  const options = {
    transport: optionsOf(destination.transport),
    certificate: optionsOf(destination.certificate),
    program: optionsOf(destination.program),
    level: optionsOf(destination.level),
    facility: optionsOf(destination.facility),
  }
  const newTransport = id ? '' : (options.transport[0]?.value ?? '')
  return {
    id: id ?? null,
    form: {
      enabled: destination.enabled === '1',
      transport: selectedOf(destination.transport) || newTransport,
      hostname,
      port,
      certificate: selectedOf(destination.certificate),
      rfc5424: destination.rfc5424 === '1',
      // No key at all when it is absent: the keys are the fields that the drawer shows.
      ...(destination.suppress !== undefined && { suppress: destination.suppress === '1' }),
      description,
      program: selectedListOf(destination.program),
      level: selectedListOf(destination.level),
      facility: selectedListOf(destination.facility),
    },
    options,
  }
}

function toWire(form: DestinationForm, options: DestinationDetail['options']) {
  const { enabled, rfc5424, suppress, program, level, facility, ...texts } = form
  return {
    ...texts,
    enabled: enabled ? '1' : '0',
    rfc5424: rfc5424 ? '1' : '0',
    ...(suppress !== undefined && { suppress: suppress ? '1' : '0' }),
    // Without options, configd could not list the applications: what is chosen is unknown, and ''
    // would choose all of them.
    ...(options.program.length > 0 && { program: program.join(',') }),
    level: level.join(','),
    facility: facility.join(','),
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

  const editor = editorSlice<DestinationForm, DestinationDetail>({
    errors: {
      load: msg('settings.logging.remote.errors.load_one'),
      save: msg('settings.logging.remote.errors.save'),
      rejected: msg('settings.logging.remote.errors.rejected'),
    },
    notify: {
      created: 'settings.logging.remote.notify.created',
      saved: 'settings.logging.remote.notify.saved',
    },
    prefix: 'destination',
    read: readDestination,
    write({ id, options }, form) {
      const body = { destination: toWire(form, options) }
      return id
        ? postJson('/syslog/settings/set_destination/{uuid}', body, { uuid: id })
        : postJson('/syslog/settings/add_destination', body)
    },
    describe: destinationLabel,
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
