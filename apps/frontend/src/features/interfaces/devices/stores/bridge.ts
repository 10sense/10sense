import { defineStore } from 'pinia'
import { InterfacesBridgeBridgedItem } from '@shared/api/generated/rules/interfaces'
import { msg } from '@shared/i18n/message'
import { BridgeSearchSchema } from '@shared/zod/interfaces/devices.dto'
import { deviceRecords, firstOf } from '../deviceRecords'
import { bridgeModel } from '../models'

export interface Bridge {
  id: string
  /** The device upstream numbers, e.g. `bridge0`. */
  device: string
  /** The member interfaces' names. */
  members: string[]
  description: string
}

/** Bridge devices (BridgeSettingsController; the model's node is `bridged`). */
export const useBridgeStore = defineStore('interfaces/devices/bridge', () =>
  deviceRecords<Bridge>({
    endpoints: {
      search: '/interfaces/bridge_settings/search_item',
      get: '/interfaces/bridge_settings/get_item',
      getOne: '/interfaces/bridge_settings/get_item/{uuid}',
      set: '/interfaces/bridge_settings/set_item/{uuid}',
      add: '/interfaces/bridge_settings/add_item',
      del: '/interfaces/bridge_settings/del_item/{uuids}',
      reconfigure: '/interfaces/bridge_settings/reconfigure',
    },
    node: 'bridge',
    model: bridgeModel,
    rules: InterfacesBridgeBridgedItem,
    check: { controller: 'bridge_settings', path: 'bridged', named: ['bridgeif'] },
    rows: (answer) =>
      BridgeSearchSchema.parse(answer).rows.map((row) => ({
        id: row.uuid,
        device: row.bridgeif,
        members: (row['%members'] || row.members).split(',').filter(Boolean),
        description: row.descr,
      })),
    describe: (form) => firstOf(form.descr, form.members),
    messages: {
      loadFailed: msg('interfaces.devices.bridge.errors.load'),
      load: msg('interfaces.devices.bridge.errors.load_one'),
      save: msg('interfaces.devices.bridge.errors.save'),
      rejected: msg('interfaces.devices.bridge.errors.rejected'),
      remove: (name) => msg('interfaces.devices.bridge.errors.remove', { name }),
      removed: (name) => msg('interfaces.devices.bridge.notify.removed', { name }),
      created: 'interfaces.devices.bridge.notify.created',
      saved: 'interfaces.devices.bridge.notify.saved',
      applied: 'interfaces.devices.bridge.applied',
    },
    applyId: 'bridge',
  })
)
