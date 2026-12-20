import { defineStore } from 'pinia'
import { postJson } from '@/lib/api'
import { actionSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'

/** Downloads of the lists that aliases are built from now, rather than on schedule. */
export const useAliasUpdatesStore = defineStore('firewall/aliasUpdates', () => {
  /** The firewall says "failed" with status 200: no reason follows. */
  async function update(list: 'geoip' | 'bogons') {
    const { status } = StatusResultSchema.parse(
      await postJson('/firewall/alias/update/{action}', {}, { action: list })
    )
    if (status !== 'ok') return []
  }

  const geoip = actionSlice<[]>({
    failed: msg('firewall.aliases.actions.errors.geoip'),
    done: msg('firewall.aliases.actions.notify.geoip'),
    run: () => update('geoip'),
  })
  const bogons = actionSlice<[]>({
    failed: msg('firewall.aliases.actions.errors.bogons'),
    done: msg('firewall.aliases.actions.notify.bogons'),
    run: () => update('bogons'),
  })

  return { geoip, bogons }
})
