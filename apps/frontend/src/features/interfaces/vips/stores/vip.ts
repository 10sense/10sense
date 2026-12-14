import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { modelCheck } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { UnusedVhidSchema, VipSearchSchema } from '@shared/zod/interfaces/vip.dto'
import { deviceRecords, firstOf, type RecordCheck } from '../../devices/deviceRecords'
import { vipModel } from '../models'

export interface Vip {
  id: string
  /** The subnet with its bits, e.g. `10.0.0.2/24`. */
  address: string
  /** The mode's name, e.g. "IP Alias". */
  type: string
  interfaceName: string
  description: string
}

const checkModel = modelCheck({ module: 'interfaces', controller: 'vip_settings', path: 'vip' })

/**
 * The firewall's check of a virtual IP, around the model's as the controller's
 * set and add do it: `network` goes to the model as its subnet and bits
 * (getVipOverlay), and their messages come back on `network`
 * (handleFormValidations).
 */
const checkVip: RecordCheck = async (id, body) => {
  const { network = '', ...vip } = (body.vip ?? {}) as Record<string, unknown>
  const [subnet = '', ...rest] = String(network).split('/')
  const bits = rest.join('/')
  const answer = SaveResultSchema.parse(
    await checkModel(id, { vip: { ...vip, subnet, subnet_bits: bits } })
  )
  if (!answer.validations) return answer
  const { 'vip.subnet': onSubnet, 'vip.subnet_bits': onBits, ...validations } = answer.validations
  const merged = [onSubnet ?? [], onBits ?? []].flat()
  return merged.length > 0
    ? { ...answer, validations: { ...validations, 'vip.network': merged } }
    : answer
}

/** Virtual IPs (VipSettingsController). */
export const useVipStore = defineStore('interfaces/vip', () => {
  const records = deviceRecords<Vip>({
    endpoints: {
      search: '/interfaces/vip_settings/search_item',
      get: '/interfaces/vip_settings/get_item',
      getOne: '/interfaces/vip_settings/get_item/{uuid}',
      set: '/interfaces/vip_settings/set_item/{uuid}',
      add: '/interfaces/vip_settings/add_item',
      del: '/interfaces/vip_settings/del_item/{uuids}',
      reconfigure: '/interfaces/vip_settings/reconfigure',
    },
    node: 'vip',
    model: vipModel,
    check: checkVip,
    rows: (answer) =>
      VipSearchSchema.parse(answer).rows.map((row) => ({
        id: row.uuid,
        address: row.address,
        type: row['%mode'] || row.mode,
        interfaceName: row['%interface'] || row.interface,
        description: row.descr,
      })),
    describe: (form) => firstOf(form.descr, form.network),
    messages: {
      loadFailed: msg('interfaces.vips.addresses.errors.load'),
      load: msg('interfaces.vips.addresses.errors.load_one'),
      save: msg('interfaces.vips.addresses.errors.save'),
      rejected: msg('interfaces.vips.addresses.errors.rejected'),
      remove: (name) => msg('interfaces.vips.addresses.errors.remove', { name }),
      removed: (name) => msg('interfaces.vips.addresses.notify.removed', { name }),
      created: 'interfaces.vips.addresses.notify.created',
      saved: 'interfaces.vips.addresses.notify.saved',
      applied: 'interfaces.vips.addresses.applied',
    },
    applyId: 'vip',
  })

  /** The first VHID no address uses, or null when all 255 are taken. */
  async function unusedVhid(): Promise<string | null> {
    const answer = UnusedVhidSchema.parse(await getJson('/interfaces/vip_settings/get_unused_vhid'))
    return answer.vhid === undefined ? null : String(answer.vhid)
  }

  return { ...records, unusedVhid }
})
