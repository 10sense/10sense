import { defineStore } from 'pinia'
import { getJson, postSearch } from '@/lib/api'
import { listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { AssignmentSearchSchema } from '@shared/zod/interfaces/assignment.dto'
import { InterfacesInfoSchema } from '@shared/zod/interfaces/overview.dto'

export interface InterfaceRow {
  /** The identifier, e.g. `lan` or `opt1`. */
  id: string
  /** The description, or the identifier in capitals. */
  name: string
  device: string
  enabled: boolean
  /** A saved change waits for reconfigure. */
  pending: boolean
  /** Has an assignment to edit: not, e.g., `lo0`. */
  editable: boolean
  /** The primary address, with its prefix length; empty without one or before the device exists. */
  ipv4: string
  ipv6: string
}

/**
 * The assigned interfaces, as saved (AssignmentController `search_item`,
 * which includes changes not applied yet, as upstream's assignments grid),
 * with their addresses as running (OverviewController `interfaces_info`, which
 * knows only applied interfaces whose device exists). Interfaces the overview
 * lists but the assignments leave out, e.g. `lo0`, follow, read only.
 */
export const useInterfacesOverviewStore = defineStore('interfaces/overview', () => {
  const list = listSlice<InterfaceRow>({
    loadFailed: msg('interfaces.overview.errors.load'),
    async fetch() {
      const [search, info] = await Promise.all([
        postSearch('/interfaces/assignment/search_item'),
        getJson('/interfaces/overview/interfaces_info'),
      ])
      const running = new Map(
        InterfacesInfoSchema.parse(info)
          .rows.filter((row) => row.identifier !== '')
          .map((row) => [row.identifier, row])
      )
      const assigned = AssignmentSearchSchema.parse(search).rows.map((row): InterfaceRow => {
        const live = running.get(row.uuid)
        return {
          id: row.uuid,
          name: row['%descr'] || row.descr || row.uuid.toUpperCase(),
          device: row.if,
          enabled: row.enable === '1',
          pending: row.pending_action !== '',
          editable: true,
          ipv4: live?.addr4 ?? '',
          ipv6: live?.addr6 ?? '',
        }
      })
      const ids = new Set(assigned.map((row) => row.id))
      const others = [...running.values()]
        .filter((row) => !ids.has(row.identifier))
        .map(
          (row): InterfaceRow => ({
            id: row.identifier,
            name: row.description,
            device: row.device,
            enabled: row.enabled === true,
            pending: false,
            editable: false,
            ipv4: row.addr4 ?? '',
            ipv6: row.addr6 ?? '',
          })
        )
      return [...assigned, ...others]
    },
  })

  return { list }
})
