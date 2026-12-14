import { computed } from 'vue'
import { defineStore } from 'pinia'
import { msg } from '@shared/i18n/message'
import { InterfacesInfoSchema } from '@shared/zod/interfaces/overview.dto'
import { getJson } from '@/lib/api'
import { listSlice } from './slices/list'

export interface NetworkInterface {
  /** "lan" */
  id: string
  /** "vtnet1" */
  device: string
  /** Tells it apart from the others. */
  name: string
}

/** Interfaces may have the same description. */
export function uniqueNames<T extends { id: string; name: string }>(interfaces: T[]): T[] {
  const isTwice = (name: string) => interfaces.filter((other) => other.name === name).length > 1
  return interfaces.map((one) =>
    isTwice(one.name) ? { ...one, name: `${one.name} (${one.id})` } : one
  )
}

/**
 * The assigned network interfaces, in the order in which to show them: the
 * one source of their names, order and colours
 * (OPNsense\Interfaces\Api\OverviewController). Upstream's own pages each have
 * a list of their own, which differ in names and order.
 */
export const useInterfacesStore = defineStore('interfaces', () => {
  const list = listSlice<NetworkInterface>({
    loadFailed: msg('app.interfaces.load_failed'),
    async fetch() {
      const { rows } = InterfacesInfoSchema.parse(
        await getJson('/interfaces/overview/interfaces_info')
      )
      const assigned = rows
        .filter(({ identifier }) => identifier)
        .map(({ identifier, device, description, config }) => ({
          id: identifier,
          device,
          name: description,
          isVirtual: config?.virtual === '1',
        }))
        .sort(
          (a, b) =>
            Number(a.isVirtual) - Number(b.isVirtual) ||
            a.name.localeCompare(b.name, undefined, { numeric: true })
        )
      return uniqueNames(assigned.map(({ id, device, name }) => ({ id, device, name })))
    },
  })

  const byId = computed(() => new Map(list.rows.map((one) => [one.id, one])))
  const byDevice = computed(() => new Map(list.rows.map((one) => [one.device, one])))
  const names = computed(() => list.rows.map(({ name }) => name))

  return { list, byId, byDevice, names }
})
