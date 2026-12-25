import { defineStore } from 'pinia'
import { InterfacesVxLanVxlanItem } from '@shared/api/generated/rules/interfaces'
import { msg } from '@shared/i18n/message'
import { VxlanSearchSchema } from '@shared/zod/interfaces/devices.dto'
import { deviceRecords } from '../deviceRecords'
import { vxlanModel } from '../models'

export interface Vxlan {
  id: string
  /** `vxlan<number>`, as upstream's grid formats the device number. */
  device: string
  /** The VXLAN network identifier. */
  vni: string
  sourceAddress: string
}

/** VXLAN devices (VxlanSettingsController). */
export const useVxlanStore = defineStore('interfaces/devices/vxlan', () =>
  deviceRecords<Vxlan>({
    endpoints: {
      search: '/interfaces/vxlan_settings/search_item',
      get: '/interfaces/vxlan_settings/get_item',
      getOne: '/interfaces/vxlan_settings/get_item/{uuid}',
      set: '/interfaces/vxlan_settings/set_item/{uuid}',
      add: '/interfaces/vxlan_settings/add_item',
      del: '/interfaces/vxlan_settings/del_item/{uuid}',
      reconfigure: '/interfaces/vxlan_settings/reconfigure',
    },
    node: 'vxlan',
    model: vxlanModel,
    rules: InterfacesVxLanVxlanItem,
    check: { controller: 'vxlan_settings', path: 'vxlan' },
    rows: (answer) =>
      VxlanSearchSchema.parse(answer).rows.map((row) => ({
        id: row.uuid,
        device: `vxlan${row.deviceId}`,
        vni: row.vxlanid,
        sourceAddress: row.vxlanlocal,
      })),
    describe: (form) => `vxlan${String(form.deviceId ?? '')}`,
    messages: {
      loadFailed: msg('interfaces.tunnels.vxlan.errors.load'),
      load: msg('interfaces.tunnels.vxlan.errors.load_one'),
      save: msg('interfaces.tunnels.vxlan.errors.save'),
      rejected: msg('interfaces.tunnels.vxlan.errors.rejected'),
      remove: (name) => msg('interfaces.tunnels.vxlan.errors.remove', { name }),
      removed: (name) => msg('interfaces.tunnels.vxlan.notify.removed', { name }),
      created: 'interfaces.tunnels.vxlan.notify.created',
      saved: 'interfaces.tunnels.vxlan.notify.saved',
      applied: 'interfaces.tunnels.vxlan.applied',
    },
    applyId: 'vxlan',
  })
)
