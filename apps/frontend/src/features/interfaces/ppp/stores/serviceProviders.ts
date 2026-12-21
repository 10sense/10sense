import { computed } from 'vue'
import { defineStore } from 'pinia'
import { i18next } from '@shared/i18n'
import { msg } from '@shared/i18n/message'
import {
  ServiceProvidersSchema,
  type ServiceCountry,
  type ServicePlan,
} from '@shared/zod/interfaces/ppp.dto'
import { getJson } from '@/lib/api'
import { formatRegion } from '@/lib/format'
import { dataSlice } from '@/store/slices'
import { dialNumbers } from '../models'

/** What a plan fills in on a modem's form, as the legacy page's script does. */
export interface PlanSettings {
  phone: string
  apn: string
  username: string
  password: string
}

/** What a plan fills in: GSM dials *99# with its access point, CDMA #777 without one. */
export function planSettings(plan: ServicePlan): PlanSettings {
  return {
    phone: plan.cdma ? dialNumbers.cdma : dialNumbers.gsm,
    apn: plan.apn,
    username: plan.username,
    password: plan.password,
  }
}

/**
 * The mobile broadband providers that a modem's form fills in from: their
 * plans, as the plugin reads them from core's database
 * (`ppps/service_providers`). Loaded once, when a form first needs them.
 */
export const useServiceProvidersStore = defineStore('interfaces/ppp/serviceProviders', () => {
  const file = dataSlice<ServiceCountry[]>({
    loadFailed: msg('interfaces.ppp.errors.load_providers'),
    async fetch() {
      return ServiceProvidersSchema.parse(await getJson('/tensense/ppps/service_providers'))
        .countries
    },
  })

  /** Loads the file, unless it has been. */
  async function load(): Promise<void> {
    if (file.data === null && !file.loading) await file.load()
  }

  /** The countries by their names in the language, in its order. */
  const countries = computed(() => {
    const collator = new Intl.Collator(i18next.language)
    return (file.data ?? [])
      .map((country) => ({ code: country.code, name: formatRegion(country.code) }))
      .sort((a, b) => collator.compare(a.name, b.name))
  })

  const country = (code: string) => file.data?.find((entry) => entry.code === code)

  /** The names of the providers of a country, in alphabetical order. */
  function providers(code: string): string[] {
    const collator = new Intl.Collator(i18next.language)
    return (country(code)?.providers ?? []).map(({ name }) => name).sort(collator.compare)
  }

  /** The plans of a provider, in the file's order. */
  function plans(code: string, provider: string): ServicePlan[] {
    return country(code)?.providers.find(({ name }) => name === provider)?.plans ?? []
  }

  return { file, load, countries, providers, plans }
})
