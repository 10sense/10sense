import { computed, onMounted, toValue, type MaybeRefOrGetter } from 'vue'
import { useInterfacesStore } from '@/store/interfacesStore'
import { provideInterfaceColors } from './interfaceColors'

/**
 * Gives the page the colours that interfaces have on every page. `shown` are
 * the names on this one: those the firewall no longer knows come last.
 */
export function useNetworkInterfaceColors(shown: MaybeRefOrGetter<string[]>) {
  const store = useInterfacesStore()
  onMounted(() => void store.list.load())
  return provideInterfaceColors(computed(() => [...new Set([...store.names, ...toValue(shown)])]))
}
