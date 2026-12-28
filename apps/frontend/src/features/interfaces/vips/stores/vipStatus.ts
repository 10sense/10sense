import { defineStore } from 'pinia'
import { ref } from 'vue'
import { postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { CarpStatusResultSchema, VipStatusSchema } from '@shared/zod/interfaces/vip.dto'

export interface VipStatus {
  /** The VHID and address: unique per row. */
  id: string
  interfaceName: string
  /** The VHID, with the advertisement frequency for CARP. */
  vhid: string
  /** The VHID alone. */
  vhidNumber: string
  /** carp, or ipalias for an IP alias on the VHID. */
  mode: string
  address: string
  /** MASTER, BACKUP, INIT or DISABLED. */
  status: string
  /** The firewall's text of the status. */
  statusText: string
}

/** The node's CARP switches (`interface show carp`). */
export interface CarpState {
  /** net.inet.carp.allow: the node takes part in CARP. */
  allowed: boolean
  /** Persistent maintenance mode: demoted until it is left, across reboots. */
  maintenance: boolean
  /** net.inet.carp.demotion. */
  demotion: string
}

/** A CARP switch: CARP allowed, or persistent maintenance mode. */
export type CarpSwitch = 'allowed' | 'maintenance'

const isSet = (value: unknown) => value === true || value === '1' || value === 1

/**
 * The CARP status of the virtual IPs and the node's CARP switches
 * (Diagnostics InterfaceController: getVipStatusAction, carpStatusAction).
 */
export const useVipStatusStore = defineStore('interfaces/vipStatus', () => {
  /** Why CARP isn't running, in the firewall's words, e.g. no CARP address defined. */
  const message = ref('')
  const carp = ref<CarpState | null>(null)

  const list = listSlice<VipStatus>({
    loadFailed: msg('interfaces.vips.status.errors.load'),
    async fetch() {
      const answer = VipStatusSchema.parse(
        await postSearch('/diagnostics/interface/get_vip_status')
      )
      // Upstream joins its two sentences with a line break tag.
      message.value = (answer.carp?.status_msg ?? '').replace(/\s*<br\s*\/?>\s*/gi, ' ')
      carp.value = answer.carp
        ? {
            allowed: answer.carp.allow === '1',
            maintenance: isSet(answer.carp.maintenancemode),
            demotion: answer.carp.demotion,
          }
        : null
      return answer.rows.map((row) => ({
        id: `${row.vhid}@${row.subnet}`,
        interfaceName: row.interface ?? '',
        vhid: row.vhid_txt || row.vhid,
        vhidNumber: row.vhid,
        mode: row.mode,
        address: row.subnet,
        status: row.status,
        statusText: row.status_txt || row.status,
      }))
    },
  })

  async function post(status: 'enable' | 'disable' | 'maintenance') {
    const answer = await postJson('/diagnostics/interface/carp_status/{status}', {}, { status })
    return CarpStatusResultSchema.parse(answer).status === 'ok'
  }

  /**
   * Turns a switch on or off at once, without an apply. CARP is allowed or
   * stopped explicitly; maintenance mode only toggles, so the state is read
   * first and the toggle sent only when it differs, lest another change since
   * the page loaded turn it the wrong way.
   */
  const change = actionSlice<[setting: CarpSwitch, on: boolean]>({
    failed: msg('interfaces.vips.status.carp.errors.change'),
    key: (setting) => setting,
    async run(setting, on) {
      if (setting === 'allowed') {
        if (!(await post(on ? 'enable' : 'disable'))) return []
      } else {
        await list.load()
        if (carp.value && carp.value.maintenance !== on && !(await post('maintenance'))) return []
      }
      await list.load()
    },
  })

  return { list, message, carp, change }
})
