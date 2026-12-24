<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import SectionNav from '@/features/app/components/SectionNav.vue'
import type { NavGroupDef } from '@/features/app/nav'
import { servicesPaths } from '../paths'
import {
  mdiBookAccount,
  mdiClockOutline,
  mdiDoorClosed,
  mdiFormatListChecks,
  mdiHeartPulse,
  mdiRadioTower,
  mdiServer,
  mdiShieldBug,
  mdiSignatureFreehand,
  mdiSwapHorizontal,
  mdiWeb,
} from '@mdi/js'

const { t } = useTranslation()

// After upstream's Services menu. Kea has a page per daemon.
const groups = computed<NavGroupDef[]>(() => [
  {
    items: [
      { label: t('services.nav.status'), icon: mdiFormatListChecks, to: servicesPaths.status },
    ],
  },
  {
    items: [
      {
        label: t('services.nav.captive_portal'),
        icon: mdiDoorClosed,
        to: servicesPaths.captivePortal,
      },
      { label: t('services.nav.dhcp_relay'), icon: mdiSwapHorizontal, to: servicesPaths.dhcpRelay },
      { label: t('services.nav.dnsmasq'), icon: mdiBookAccount, to: servicesPaths.dnsmasq },
      { label: t('services.nav.intrusion_detection'), icon: mdiShieldBug, to: servicesPaths.ids },
      { label: t('services.nav.kea_dhcpv4'), icon: mdiServer, to: servicesPaths.keaDhcpv4 },
      { label: t('services.nav.kea_dhcpv6'), icon: mdiServer, to: servicesPaths.keaDhcpv6 },
      { label: t('services.nav.kea_ddns'), icon: mdiSignatureFreehand, to: servicesPaths.keaDdns },
      { label: t('services.nav.monit'), icon: mdiHeartPulse, to: servicesPaths.monit },
      {
        label: t('services.nav.network_time'),
        icon: mdiClockOutline,
        to: servicesPaths.networkTime,
      },
      {
        label: t('services.nav.router_advertisements'),
        icon: mdiRadioTower,
        to: servicesPaths.routerAdvertisements,
      },
      { label: t('services.nav.unbound'), icon: mdiWeb, to: servicesPaths.unbound },
    ],
  },
])
</script>

<template>
  <SectionNav :groups="groups" />
</template>
