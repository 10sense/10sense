import { computed, onMounted, type ComputedRef } from 'vue'
import type { Option } from '@shared/zod/common.dto'
import { useDnsmasqSettingsStore } from '../stores/settings'

/**
 * The interface options of a record (DHCP ranges, options, boot options): only
 * the interfaces Dnsmasq serves DHCP on, plus "Any" and the record's own.
 * Upstream offers every interface, though a record on one Dnsmasq does not
 * listen on never takes effect.
 */
export function useDhcpInterfaceOptions(
  all: () => Option[],
  current: () => unknown
): ComputedRef<Option[]> {
  const settings = useDnsmasqSettingsStore()
  onMounted(() => {
    if (!settings.form.saved && !settings.form.loading) void settings.form.load()
  })
  return computed(() =>
    all().filter(({ value }) => value === '' || value === current() || settings.servesDhcp(value))
  )
}
