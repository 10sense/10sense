import { computed } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { saveOutcome, settingsFormSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { GeoipSchema } from '@shared/zod/firewall/alias.dto'
import { useAliasesStore } from './aliases'

export interface GeoipForm {
  url: string
}

/** What was downloaded from the source, as the firewall reports it. */
export interface GeoipState {
  /** When the vendor made the lists; null before a download. */
  timestamp: string | null
  /** Address ranges downloaded. */
  addressCount: number
  /** Aliases of type GeoIP. */
  usages: number
  /** The firmware mirror is a subscription's, which brings its own source. */
  subscription: boolean
}

/**
 * Where GeoIP aliases get their address ranges (`get_geo_ip`, `set_geo_ip`).
 * A save waits for the aliases' apply, as upstream's Apply saves it first.
 */
export const useGeoipStore = defineStore('firewall/geoip', () => {
  const aliases = useAliasesStore()

  const form = settingsFormSlice<GeoipForm, GeoipState>({
    errors: {
      load: msg('firewall.aliases.geoip.errors.load'),
      save: msg('firewall.aliases.geoip.errors.save'),
      rejected: msg('firewall.aliases.geoip.errors.rejected'),
    },
    saved: 'firewall.aliases.geoip.saved',
    id: 'settings:geoip',
    apply: aliases.apply,
    async read() {
      const { geoip } = GeoipSchema.parse(await getJson('/firewall/alias/get_geo_ip')).alias
      return {
        form: { url: geoip.url },
        options: {
          timestamp: geoip.timestamp,
          addressCount: geoip.address_count,
          usages: geoip.usages,
          subscription: geoip.subscription ?? false,
        },
      }
    },
    async write({ url }) {
      return saveOutcome(
        await postJson('/firewall/alias/set_geo_ip', { alias: { geoip: { url } } }),
        'alias.geoip'
      )
    },
  })

  /**
   * GeoIP aliases have nothing to match against: no source is set and none
   * came with a subscription. Upstream says so on opening the page.
   */
  const unsourced = computed(() => {
    const state = form.options
    return !!state && state.usages > 0 && !state.subscription && state.addressCount === 0
  })

  return { form, unsourced }
})
