import { defineStore } from 'pinia'
import { InterfacesNeighborNeighborItem } from '@shared/api/generated/rules/interfaces'
import { msg } from '@shared/i18n/message'
import { NeighborSearchSchema } from '@shared/zod/interfaces/neighbor.dto'
import { deviceRecords, firstOf } from '../../devices/deviceRecords'
import { neighborModel } from '../models'

export interface Neighbor {
  id: string
  mac: string
  ip: string
  description: string
  /** Where the entry comes from: `manual` for those added here. */
  origin: string
  /** Added here, so it can be edited and removed. */
  editable: boolean
}

/** Static ARP and NDP entries (NeighborSettingsController). */
export const useNeighborStore = defineStore('interfaces/neighbor', () =>
  deviceRecords<Neighbor>({
    endpoints: {
      search: '/interfaces/neighbor_settings/search_item',
      get: '/interfaces/neighbor_settings/get_item',
      getOne: '/interfaces/neighbor_settings/get_item/{uuid}',
      set: '/interfaces/neighbor_settings/set_item/{uuid}',
      add: '/interfaces/neighbor_settings/add_item',
      del: '/interfaces/neighbor_settings/del_item/{uuid}',
      reconfigure: '/interfaces/neighbor_settings/reconfigure',
    },
    node: 'neighbor',
    model: neighborModel,
    rules: InterfacesNeighborNeighborItem,
    check: { controller: 'neighbor_settings', path: 'neighbor' },
    rows: (answer) =>
      NeighborSearchSchema.parse(answer).rows.map((row) => ({
        id: row.uuid,
        mac: row.etheraddr,
        ip: row.ipaddress,
        description: row.descr,
        origin: row.origin,
        editable: row.origin === 'manual',
      })),
    describe: (form) => firstOf(form.descr, form.ipaddress),
    messages: {
      loadFailed: msg('interfaces.neighbors.errors.load'),
      load: msg('interfaces.neighbors.errors.load_one'),
      save: msg('interfaces.neighbors.errors.save'),
      rejected: msg('interfaces.neighbors.errors.rejected'),
      remove: (name) => msg('interfaces.neighbors.errors.remove', { name }),
      removed: (name) => msg('interfaces.neighbors.notify.removed', { name }),
      created: 'interfaces.neighbors.notify.created',
      saved: 'interfaces.neighbors.notify.saved',
      applied: 'interfaces.neighbors.applied',
    },
    applyId: 'neighbor',
  })
)
