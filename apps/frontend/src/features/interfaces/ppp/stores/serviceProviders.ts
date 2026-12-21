import { computed } from 'vue'
import { defineStore } from 'pinia'
import { i18next } from '@shared/i18n'
import { msg } from '@shared/i18n/message'
import { getFile } from '@/lib/api'
import { formatRegion } from '@/lib/format'
import { dataSlice } from '@/store/slices'
import { dialNumbers } from '../models'

/** A way to connect that a provider offers: a GSM access point, or its CDMA network. */
export interface ServicePlan {
  name: string
  /** The access point; empty on CDMA, which has none. */
  apn: string
  username: string
  password: string
  cdma: boolean
}

export interface ServiceProvider {
  name: string
  plans: ServicePlan[]
}

export interface ServiceCountry {
  /** ISO 3166, in capitals. */
  code: string
  providers: ServiceProvider[]
}

/** What a plan fills in on a modem's form, as the legacy page's script does. */
export interface PlanSettings {
  phone: string
  apn: string
  username: string
  password: string
}

/** The element children of `parent` named `name`. */
const childrenNamed = (parent: Element, name: string): Element[] =>
  Array.from(parent.children).filter((child) => child.localName === name)

const textOf = (parent: Element, name: string): string =>
  childrenNamed(parent, name)[0]?.textContent?.trim() ?? ''

/** The name without a language, as upstream lists it; the English one. */
const nameOf = (parent: Element): string =>
  childrenNamed(parent, 'name')
    .find((name) => !name.hasAttribute('xml:lang'))
    ?.textContent?.trim() ?? ''

/**
 * The plans of a provider: its GSM access points for the internet (one without
 * a usage is), and each of its CDMA networks. A plan's name falls back on its
 * access point, or the provider's name on CDMA, as getserviceproviders.php does.
 */
function plansOf(provider: Element, providerName: string): ServicePlan[] {
  const plans: ServicePlan[] = []
  for (const gsm of childrenNamed(provider, 'gsm')) {
    for (const apn of childrenNamed(gsm, 'apn')) {
      const usage = childrenNamed(apn, 'usage')[0]?.getAttribute('type') ?? 'internet'
      const value = apn.getAttribute('value') ?? ''
      if (usage !== 'internet' || value === '') continue
      plans.push({
        name: nameOf(apn) || value,
        apn: value,
        username: textOf(apn, 'username'),
        password: textOf(apn, 'password'),
        cdma: false,
      })
    }
  }
  for (const cdma of childrenNamed(provider, 'cdma')) {
    plans.push({
      name: nameOf(cdma) || providerName,
      apn: '',
      username: textOf(cdma, 'username'),
      password: textOf(cdma, 'password'),
      cdma: true,
    })
  }
  return plans
}

/**
 * Reads core's serviceproviders.xml (the mobile-broadband-provider-info
 * database): the countries, their providers and their plans. A provider
 * without a plan for the internet is left out, and so is a country without
 * providers.
 */
export function parseServiceProviders(xml: string): ServiceCountry[] {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('serviceproviders.xml does not parse')
  }
  const countries: ServiceCountry[] = []
  for (const country of childrenNamed(doc.documentElement, 'country')) {
    const code = (country.getAttribute('code') ?? '').toUpperCase()
    const providers = childrenNamed(country, 'provider')
      .map((provider) => {
        const name = nameOf(provider)
        return { name, plans: plansOf(provider, name) }
      })
      .filter((provider) => provider.name !== '' && provider.plans.length > 0)
    if (code !== '' && providers.length > 0) countries.push({ code, providers })
  }
  return countries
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
 * The mobile broadband providers that a modem's form (PPP) fills in from. The
 * plugin serves core's file as it is (`ppps/service_providers`); it is read
 * once, when a form first needs it.
 */
export const useServiceProvidersStore = defineStore('interfaces/ppp/serviceProviders', () => {
  const file = dataSlice<ServiceCountry[]>({
    loadFailed: msg('interfaces.ppp.errors.load_providers'),
    async fetch() {
      const { blob } = await getFile('/tensense/ppps/service_providers')
      return parseServiceProviders(await blob.text())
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
