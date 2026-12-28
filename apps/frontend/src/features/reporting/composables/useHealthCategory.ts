import { useTranslation } from 'i18next-vue'
import type { ParseKeys } from 'i18next'

const names: Record<string, ParseKeys> = {
  packets: 'reporting.health.categories.packets',
  quality: 'reporting.health.categories.quality',
  services: 'reporting.health.categories.services',
  system: 'reporting.health.categories.system',
  traffic: 'reporting.health.categories.traffic',
  vpnusers: 'reporting.health.categories.vpnusers',
}

/** The name of a category of reports; the firewall's own for one that is new to the app. */
export function healthCategoryName(t: (key: ParseKeys) => string, category: string): string {
  const key = names[category]
  return key ? t(key) : category
}

/** `healthCategoryName` in a component, in the language shown. */
export function useHealthCategory() {
  const { t } = useTranslation()
  return (category: string) => healthCategoryName((key) => t(key), category)
}
