import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { csvSlices, modelCheck, recordSlices } from '@/store/slices'
import { KeaKeaDhcpv4ReservationsReservationItem } from '@shared/api/generated/rules/kea'
import { msg } from '@shared/i18n/message'
import { Reservation4SearchSchema, type Reservation4SearchRow } from '@shared/zod/services/kea.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { reservationModel } from '../models'
import { useKeaServiceStore } from '../../stores/service'

export interface Reservation4 {
  id: string
  /** The subnet's uuid. */
  subnetId: string
  /** The subnet, e.g. 192.168.1.0/24. */
  subnet: string
  ip: string
  mac: string
  clientId: string
  hostname: string
  description: string
}

function toReservation(row: Reservation4SearchRow): Reservation4 {
  const { uuid: id, hostname, description } = row
  return {
    id,
    subnetId: row.subnet,
    subnet: row['%subnet'] ?? row.subnet,
    ip: row.ip_address,
    mac: row.hw_address,
    clientId: row.client_id,
    hostname,
    description,
  }
}

/** The values a new reservation starts with, e.g. from a lease. */
export interface ReservationPrefill {
  subnet?: string
  ip_address?: string
  hostname?: string
  hw_address?: string
  client_id?: string
}

/** A reservation by its hostname, else its address. */
export const reservationName = (form: ModelValues) =>
  String(form.hostname || form.ip_address || form.hw_address || '')

/** Reservations (Dhcpv4Controller, `*Reservation`), with CSV import and export. */
export const useKeaReservations4Store = defineStore('services/kea/dhcpv4/reservations', () => {
  const service = useKeaServiceStore()

  /** What the next new reservation starts with, as upstream's "Add reservation" on a lease. */
  const prefill = ref<ReservationPrefill | null>(null)

  const { list, editor, removal } = recordSlices<Reservation4>({
    apply: () => service.apply,
    list: {
      loadFailed: msg('services.kea.dhcpv4.reservations.errors.load'),
      async fetch() {
        const { rows } = Reservation4SearchSchema.parse(
          await postSearch('/kea/dhcpv4/search_reservation')
        )
        return rows.map(toReservation)
      },
    },
    editor: {
      fields: schemaFields(reservationModel),
      node: 'reservation',
      get: (id) =>
        id
          ? getJson('/kea/dhcpv4/get_reservation/{uuid}', { uuid: id })
          : getJson('/kea/dhcpv4/get_reservation'),
      set: (id, body) =>
        id
          ? postJson('/kea/dhcpv4/set_reservation/{uuid}', body, { uuid: id })
          : postJson('/kea/dhcpv4/add_reservation', body),
      verify: modelCheck({ module: 'kea', controller: 'dhcpv4', path: 'reservations.reservation' }),
      rules: KeaKeaDhcpv4ReservationsReservationItem,
      errors: {
        load: msg('services.kea.dhcpv4.reservations.errors.load_one'),
        save: msg('services.kea.dhcpv4.reservations.errors.save'),
        rejected: msg('services.kea.dhcpv4.reservations.errors.rejected'),
      },
      notify: {
        created: 'services.kea.dhcpv4.reservations.notify.created',
        saved: 'services.kea.dhcpv4.reservations.notify.saved',
      },
      describe: reservationName,
      initial: (form) => ({ ...form, ...prefill.value }),
      seeded: () => Object.keys(prefill.value ?? {}).length > 0,
    },
    remove: (uuid) => postJson('/kea/dhcpv4/del_reservation/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.kea.dhcpv4.reservations.errors.remove', { name }),
    removed: (name) => msg('services.kea.dhcpv4.reservations.notify.removed', { name }),
  })

  /**
   * The reservations as CSV. An import adds and updates them, as exported
   * (keyed by MAC address and subnet). The firewall puts a row without a subnet
   * in the subnet of its address.
   */
  const { exportCsv, importCsv } = csvSlices({
    download: '/kea/dhcpv4/download_reservations',
    upload: '/kea/dhcpv4/upload_reservations',
    fallbackName: 'kea_reservations.csv',
    exportFailed: msg('services.kea.dhcpv4.reservations.errors.export'),
    importFailed: msg('services.kea.dhcpv4.reservations.errors.import'),
    rowError: (row, message) =>
      msg('services.kea.dhcpv4.reservations.import.row_error', { row, message }),
    imported: (counts) => msg('services.kea.dhcpv4.reservations.notify.imported', counts),
    reload: () => list.load(),
    apply: service.apply,
  })

  return { list, prefill, editor, removal, exportCsv, importCsv }
})
