import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { downloadFailure, downloadFile } from '@/lib/download'
import { actionSlice, modelCheck, notifyDone, recordSlices } from '@/store/slices'
import { KeaKeaDhcpv6ReservationsReservationItem } from '@shared/api/generated/rules/kea'
import { msg } from '@shared/i18n/message'
import { CsvImportResultSchema } from '@shared/zod/common.dto'
import { Reservation6SearchSchema, type Reservation6SearchRow } from '@shared/zod/services/kea.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { reservationModel } from '../models'
import { useKeaServiceStore } from '../../stores/service'
import { useKeaSubnets6Store } from './subnets'

export interface Reservation6 {
  id: string
  /** The subnet's uuid. */
  subnetId: string
  /** The subnet's interface and prefix, e.g. "lan 2001:db8:10::/64". */
  subnet: string
  ip: string
  /** The host part of the address in a subnet of a dynamic prefix, e.g. "::1"; else empty. */
  ipSuffix: string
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
    ipSuffix: row.ip_address_suffix,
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
  ip_address_suffix?: string
  prefix?: string
  hostname?: string
  duid?: string
  hw_address?: string
}

/** A reservation by its hostname, else its address, suffix or prefix, else its client. */
export const reservationName = (form: ModelValues) =>
  String(
    form.hostname ||
      form.ip_address ||
      form.ip_address_suffix ||
      form.prefix ||
      form.duid ||
      form.hw_address ||
      ''
  )

const checkReservation = modelCheck({
  module: 'kea',
  controller: 'dhcpv6',
  path: 'reservations.reservation',
})

/** Reservations (Dhcpv6Controller, `*Reservation`), with CSV import and export. */
export const useKeaReservations6Store = defineStore('services/kea/dhcpv6/reservations', () => {
  const service = useKeaServiceStore()
  const subnets = useKeaSubnets6Store()

  /** What the next new reservation starts with, as upstream's "Add reservation" on a lease. */
  const prefill = ref<ReservationPrefill | null>(null)

  /**
   * The address fields the reservation's subnet refuses: the address and prefix
   * with a dynamic prefix, else the suffix. While the subnets load, a suffix
   * tells. None when the subnet is not among them, e.g. as they failed to load:
   * the firewall's messages then say what it takes. None either on a firewall
   * before 26.7.12, which has no suffix.
   */
  function refusedFields(form: Record<string, unknown>): string[] {
    if (form.ip_address_suffix === undefined) return []
    const subnet = subnets.list.rows.find(({ id }) => id === form.subnet)
    if (!subnet && form.subnet && (subnets.list.loaded || subnets.list.error)) return []
    const dynamic = subnet ? subnet.dynamicPrefix : form.ip_address_suffix !== ''
    return dynamic ? ['ip_address', 'prefix'] : ['ip_address_suffix']
  }

  /**
   * A reservation as the firewall takes it: without what its subnet refuses,
   * e.g. an address left from the subnet chosen before.
   */
  const accepted = <F extends Record<string, unknown>>(form: F): F => ({
    ...form,
    ...Object.fromEntries(refusedFields(form).map((key) => [key, ''])),
  })
  const wireOf = (body: Record<string, unknown>) => ({
    reservation: accepted(body.reservation as Record<string, unknown>),
  })

  const { list, editor, removal } = recordSlices<Reservation6>({
    apply: () => service.apply,
    list: {
      loadFailed: msg('services.kea.dhcpv6.reservations.errors.load'),
      async fetch() {
        const { rows } = Reservation6SearchSchema.parse(
          await postSearch('/kea/dhcpv6/search_reservation')
        )
        return rows.map(toReservation)
      },
    },
    editor: {
      fields: schemaFields(reservationModel),
      node: 'reservation',
      get: (id) =>
        id
          ? getJson('/kea/dhcpv6/get_reservation/{uuid}', { uuid: id })
          : getJson('/kea/dhcpv6/get_reservation'),
      set: (id, body) =>
        id
          ? postJson('/kea/dhcpv6/set_reservation/{uuid}', wireOf(body), { uuid: id })
          : postJson('/kea/dhcpv6/add_reservation', wireOf(body)),
      verify: (id, body) => checkReservation(id, wireOf(body)),
      rules: KeaKeaDhcpv6ReservationsReservationItem,
      errors: {
        load: msg('services.kea.dhcpv6.reservations.errors.load_one'),
        save: msg('services.kea.dhcpv6.reservations.errors.save'),
        rejected: msg('services.kea.dhcpv6.reservations.errors.rejected'),
      },
      notify: {
        created: 'services.kea.dhcpv6.reservations.notify.created',
        saved: 'services.kea.dhcpv6.reservations.notify.saved',
      },
      describe: (form) => reservationName(accepted(form)),
      initial: (form) => ({ ...form, ...prefill.value }),
      seeded: () => Object.keys(prefill.value ?? {}).length > 0,
    },
    remove: (uuid) => postJson('/kea/dhcpv6/del_reservation/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.kea.dhcpv6.reservations.errors.remove', { name }),
    removed: (name) => msg('services.kea.dhcpv6.reservations.notify.removed', { name }),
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
      notifyDone(
        {
          severity: 'success',
          message: msg('services.kea.dhcpv6.reservations.notify.imported', {
            inserted: result.inserted,
            updated: result.updated,
          }),
        },
        service.apply
      )
    },
  })

  return { list, prefill, refusedFields, editor, removal, exportCsv, importCsv }
})
