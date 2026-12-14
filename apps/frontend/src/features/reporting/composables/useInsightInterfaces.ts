import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import { useInterfacesStore } from '@/store/interfacesStore'
import { useInsightStore } from '../stores/insight'

/** The interface index of flows that did not come in, or go out, through one. */
const NONE = '0'

/** The interfaces that Insight has data of, by device, named and coloured as elsewhere. */
export function useInsightInterfaces() {
  const interfaces = useInterfacesStore()
  const insight = useInsightStore()
  const { t } = useTranslation()

  function nameOf(device: string): string {
    if (device === NONE) return t('reporting.insight.no_interface')
    const known = insight.source.data?.interfaces.find((one) => one.device === device)
    return interfaces.byDevice.get(device)?.name ?? known?.name ?? device
  }

  /** In the order of the app's list; the ones that are not in it follow, "No interface" last. */
  const devices = computed(() => {
    const order = interfaces.list.rows.map(({ device }) => device)
    const rank = (device: string) => {
      if (device === NONE) return Infinity
      return order.includes(device) ? order.indexOf(device) : order.length
    }
    return [...(insight.active.data ?? [])].sort((a, b) => {
      const [x, y] = [rank(a), rank(b)]
      return x === y ? a.localeCompare(b) : x - y
    })
  })
  const colors = useNetworkInterfaceColors(() => devices.value.map(nameOf))

  /** The choices of a select; what is `chosen` stays one, whether it has data or not. */
  function optionsWith(chosen: string) {
    const shown = devices.value.filter((device) => device !== NONE)
    if (chosen && !shown.includes(chosen)) shown.push(chosen)
    return shown.map((device) => ({ value: device, label: nameOf(device) }))
  }

  return { devices, nameOf, colors, optionsWith }
}
