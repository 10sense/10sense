import { defineStore } from 'pinia'
import { msg } from '@shared/i18n/message'
import { VlanSearchSchema } from '@shared/zod/interfaces/devices.dto'
import { deviceRecords } from '../deviceRecords'
import { vlanModel } from '../models'

export interface Vlan {
  id: string
  /** The device, e.g. `vlan01`, with " [<interface>]" once assigned. */
  device: string
  parent: string
  tag: string
  description: string
}

/** VLAN devices (VlanSettingsController). */
export const useVlanStore = defineStore('interfaces/devices/vlan', () =>
  deviceRecords<Vlan>({
    endpoints: {
      search: '/interfaces/vlan_settings/search_item',
      get: '/interfaces/vlan_settings/get_item',
      getOne: '/interfaces/vlan_settings/get_item/{uuid}',
      set: '/interfaces/vlan_settings/set_item/{uuid}',
      add: '/interfaces/vlan_settings/add_item',
      del: '/interfaces/vlan_settings/del_item/{uuids}',
      reconfigure: '/interfaces/vlan_settings/reconfigure',
    },
    node: 'vlan',
    model: vlanModel,
    // The firewall names the device when the field is empty (generateVlanIfName).
    check: { controller: 'vlan_settings', path: 'vlan', named: ['vlanif'] },
    rows: (answer) =>
      VlanSearchSchema.parse(answer).rows.map((row) => ({
        id: row.uuid,
        device: row.vlanif,
        parent: row['%if'] || row.if,
        tag: row.tag,
        description: row.descr,
      })),
    describe: (form) => String(form.vlanif || form.descr || ''),
    messages: {
      loadFailed: msg('interfaces.devices.vlan.errors.load'),
      load: msg('interfaces.devices.vlan.errors.load_one'),
      save: msg('interfaces.devices.vlan.errors.save'),
      rejected: msg('interfaces.devices.vlan.errors.rejected'),
      remove: (name) => msg('interfaces.devices.vlan.errors.remove', { name }),
      removed: (name) => msg('interfaces.devices.vlan.notify.removed', { name }),
      created: 'interfaces.devices.vlan.notify.created',
      saved: 'interfaces.devices.vlan.notify.saved',
      applied: 'interfaces.devices.vlan.applied',
    },
    applyId: 'vlan',
  })
)
