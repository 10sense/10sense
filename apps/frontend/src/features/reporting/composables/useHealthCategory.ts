import { useTranslation } from 'i18next-vue'

/** The name of a category of reports; the firewall's own for one that is new to the app. */
export function useHealthCategory() {
  const { t } = useTranslation()
  const names: Record<string, () => string> = {
    packets: () => t('reporting.health.categories.packets'),
    quality: () => t('reporting.health.categories.quality'),
    services: () => t('reporting.health.categories.services'),
    system: () => t('reporting.health.categories.system'),
    traffic: () => t('reporting.health.categories.traffic'),
    vpnusers: () => t('reporting.health.categories.vpnusers'),
  }
  return (category: string) => names[category]?.() ?? category
}
