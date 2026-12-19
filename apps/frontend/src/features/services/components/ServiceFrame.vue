<script setup lang="ts">
/**
 * The frame of a service's page of tabs, as their parent route (see
 * `PageFrame`): stays mounted from tab to tab, with the service's controls.
 */
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import PageFrame from '@/features/app/components/PageFrame.vue'
import ServiceControls from '@/features/app/components/ServiceControls.vue'
import type { ServiceControlSlice } from '@/store/slices'
import { servicePages, type ServicePageId } from '../pages'
import { useCaptivePortalServiceStore } from '../captiveportal/stores/service'
import { useDnsmasqServiceStore } from '../dnsmasq/stores/service'
import { useIdsServiceStore } from '../ids/stores/service'
import { useKeaServiceStore } from '../kea/stores/service'
import { useMonitServiceStore } from '../monit/stores/service'
import { useNtpdServiceStore } from '../ntpd/stores/service'
import { useRadvdServiceStore } from '../radvd/stores/service'
import { useUnboundServiceStore } from '../unbound/stores/service'

const props = defineProps<{ page: ServicePageId }>()

/** Start, stop and restart of each page's service, next to the title. */
const controls: Partial<Record<ServicePageId, () => ServiceControlSlice>> = {
  unbound: () => useUnboundServiceStore().control,
  keaDhcpv4: () => useKeaServiceStore().control,
  keaDhcpv6: () => useKeaServiceStore().control,
  keaDdns: () => useKeaServiceStore().control,
  captivePortal: () => useCaptivePortalServiceStore().control,
  dnsmasq: () => useDnsmasqServiceStore().control,
  ids: () => useIdsServiceStore().control,
  routerAdvertisements: () => useRadvdServiceStore().control,
  monit: () => useMonitServiceStore().control,
  networkTime: () => useNtpdServiceStore().control,
}
// A route's page is fixed: the frame is a new one for another page.
const control = controls[props.page]?.()

const { t } = useTranslation()
const def = computed(() => servicePages[props.page])
const tabs = computed(() => def.value.tabs.map(({ labelKey, to }) => ({ label: t(labelKey), to })))
</script>

<template>
  <PageFrame
    :title="t(def.titleKey)"
    :views="t(def.viewsKey)"
    :tabs="tabs"
  >
    <template
      v-if="control"
      #controls
    >
      <ServiceControls :control="control" />
    </template>
  </PageFrame>
</template>
