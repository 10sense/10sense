import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { downloadFailure, saveText } from '@/lib/download'
import { actionSlice, modelSettingsSlice } from '@/store/slices'
import { IPsecIPsec } from '@shared/api/generated/rules/ipsec'
import { msg, text } from '@shared/i18n/message'
import { SwanctlFileSchema } from '@shared/zod/vpn/ipsec.dto'
import { settingsFields } from '../fields'
import { useIpsecServiceStore } from './service'

/** `swanctl.conf_20261219-101500.txt`, as upstream names the download. */
function swanctlName(now = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  return `swanctl.conf_${date}-${time}.txt`
}

/**
 * IPsec's general and charon settings (SettingsController `get`/`set`). As the
 * other IPsec tabs, a save waits for IPsec's Apply.
 */
export const useIpsecSettingsStore = defineStore('vpn/ipsec/settings', () => {
  const form = modelSettingsSlice({
    errors: {
      load: msg('vpn.ipsec_settings.errors.load'),
      save: msg('vpn.ipsec_settings.errors.save'),
      rejected: msg('vpn.ipsec_settings.errors.rejected'),
    },
    saved: 'vpn.ipsec_settings.saved',
    apply: useIpsecServiceStore().apply,
    id: 'settings:ipsec',
    fields: settingsFields,
    node: 'ipsec',
    get: () => getJson('/ipsec/settings/get'),
    set: (body) => postJson('/ipsec/settings/set', body),
    rules: IPsecIPsec,
  })

  /** Saves the swanctl.conf the firewall generated: keys and secrets included. */
  const swanctl = actionSlice({
    failed: msg('vpn.ipsec_settings.swanctl.errors.download'),
    failure: downloadFailure,
    async run() {
      const answer = SwanctlFileSchema.parse(await getJson('/ipsec/connections/swanctl'))
      if (answer.status !== 'success') return answer.message ? [text(answer.message)] : []
      saveText(answer.content ?? '', swanctlName())
    },
  })

  return { form, swanctl }
})
