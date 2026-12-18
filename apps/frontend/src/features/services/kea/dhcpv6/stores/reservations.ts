import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { downloadFailure, downloadFile } from '@/lib/download'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { CsvImportResultSchema, SaveResultSchema } from '@shared/zod/common.dto'
import { Reservation6SearchSchema, type Reservation6SearchRow } from '@shared/zod/services/kea.dto'
import type { ModelValues } from '@/lib/modelForm'
import { schemaFields } from '@/lib/modelSchema'
import { reservationModel } from '../models'
import { useKeaServiceStore } from '../../stores/service'

export interface Reservation6 {
  id: string
  /** The subnet's uuid. */
  subnetId: string
  /** The subnet's interface and prefix, e.g. "lan 2001:db8:10::/64". */
  subnet: string
  ip: string
  /** A delegated prefix, e.g. 2001:db8:10:f000::/56. */
  prefix: string
  duid: string
  mac: string
  hostname: string
  description: string
}

function toReservation(row: Reservation6SearchRow): Reservation6 {
  const { uuid: id, hostname, description } = row
  return {
    id,
    subnetId: row.subnet,
    subnet: row['%subnet'] ?? row.subnet,
    ip: row.ip_address,
    prefix: row.prefix,
    duid: row.duid,
    mac: row.hw_address,
    hostname,
    description,
  }
}

/** The values a new reservation starts with, e.g. from a lease. */
export interface ReservationPrefill {
  subnet?: string
  ip_address?: string
  prefix?: string
  hostname?: string
  duid?: string
  hw_address?: string
}

/** A reservation by its hostname, else its address or prefix, else its client. */
export const reservationName = (form: ModelValues) =>
  String(form.hostname || form.ip_address || form.prefix || form.duid || form.hw_address || '')

/** Reservations (Dhcpv6Controller, `*Reservation`), with CSV import and export. */
export const useKeaReservations6Store = defineStore('services/kea/dhcpv6/reservations', () => {
  const service = useKeaServiceStore()

  const list = listSlice<Reservation6>({
    loadFailed: msg('services.kea.dhcpv6.reservations.errors.load'),
    async fetch() {
      const { rows } = Reservation6SearchSchema.parse(
        await postSearch('/kea/dhcpv6/search_reservation')
      )
      return rows.map(toReservation)
    },
  })

  /** What the next new reservation starts with, as upstream's "Add reservation" on a lease. */
  const prefill = ref<ReservationPrefill | null>(null)

  const editor = modelEditorSlice({
    fields: schemaFields(reservationModel),
    node: 'reservation',
    get: (id) =>
      id
        ? getJson('/kea/dhcpv6/get_reservation/{uuid}', { uuid: id })
        : getJson('/kea/dhcpv6/get_reservation'),
    set: (id, body) =>
      id
        ? postJson('/kea/dhcpv6/set_reservation/{uuid}', body, { uuid: id })
        : postJson('/kea/dhcpv6/add_reservation', body),
    verify: modelCheck({ module: 'kea', controller: 'dhcpv6', path: 'reservations.reservation' }),
    errors: {
      load: msg('services.kea.dhcpv6.reservations.errors.load_one'),
      save: msg('services.kea.dhcpv6.reservations.errors.save'),
      rejected: msg('services.kea.dhcpv6.reservations.errors.rejected'),
    },
    apply: service.apply,
    notify: {
      created: 'services.kea.dhcpv6.reservations.notify.created',
      saved: 'services.kea.dhcpv6.reservations.notify.saved',
    },
    describe: reservationName,
    initial: (form) => ({ ...form, ...prefill.value }),
    onSaved: () => list.load(),
  })

  const removal = actionSlice<[id: string, name: string]>({
    apply: service.apply,
    failed: (_, name) => msg('services.kea.dhcpv6.reservations.errors.remove', { name }),
    done: (_, name) => msg('services.kea.dhcpv6.reservations.notify.removed', { name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/kea/dhcpv6/del_reservation/{uuid}', {}, { uuid })
      )
      if (result !== 'deleted') return []
      await list.load()
    },
  })

  /** Downloads the reservations as CSV. */
  const exportCsv = actionSlice<[]>({
    failed: msg('services.kea.dhcpv6.reservations.errors.export'),
    failure: downloadFailure,
    async run() {
      await downloadFile('/kea/dhcpv6/download_reservations', undefined, {
        fallbackName: 'kea_reservations6.csv',
      })
    },
  })

  /**
   * Adds and updates reservations from CSV, as exported (keyed by DUID and
   * subnet). The firewall puts a row without a subnet in the subnet of its
   * address, saves the rows it accepts and names the others.
   */
  const importCsv = actionSlice<[payload: string]>({
    failed: msg('services.kea.dhcpv6.reservations.errors.import'),
    async run(payload) {
      const result = CsvImportResultSchema.parse(
        await postJson('/kea/dhcpv6/upload_reservations', { payload })
      )
      const changed = result.inserted + result.updated > 0
      if (changed) await list.load()
      const rejected = result.validations.map(({ sequence, message }) =>
        msg('services.kea.dhcpv6.reservations.import.row_error', {
          row: Number(sequence) + 1,
          message,
        })
      )
      // What was imported is pending, also when some rows were refused.
      if (rejected.length > 0) {
        if (changed) service.apply.mark()
        return rejected
      }
      service.apply.mark({
        severity: 'success',
        message: msg('services.kea.dhcpv6.reservations.notify.imported', {
          inserted: result.inserted,
          updated: result.updated,
        }),
      })
    },
  })

  return { list, prefill, editor, removal, exportCsv, importCsv }
})
