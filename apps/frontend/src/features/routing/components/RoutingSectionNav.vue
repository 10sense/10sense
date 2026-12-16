<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import SectionNav from '@/features/app/components/SectionNav.vue'
import type { NavGroupDef } from '@/features/app/nav'
import { routingPaths } from '../paths'
import {
  mdiDoorOpen,
  mdiLayers,
  mdiSatelliteUplink,
  mdiShoePrint,
  mdiSignDirection,
  mdiSourceBranch,
} from '@mdi/js'

const { t } = useTranslation()

// Static tier 1 for the mock. Items without `to` render disabled.
const groups = computed<NavGroupDef[]>(() => [
  {
    items: [
      { label: t('routing.nav.routes'), icon: mdiSignDirection, to: routingPaths.routes },
      { label: t('routing.nav.gateways'), icon: mdiDoorOpen, to: routingPaths.gateways },
      {
        label: t('routing.nav.gateway_groups'),
        icon: mdiLayers,
        to: routingPaths.gatewayGroups,
      },
      { label: t('routing.nav.policy_routing'), icon: mdiSourceBranch },
    ],
  },
  {
    heading: t('routing.nav.diagnostics'),
    items: [
      { label: t('routing.nav.trace_route'), icon: mdiShoePrint, to: routingPaths.traceRoute },
      { label: t('routing.nav.ping'), icon: mdiSatelliteUplink, to: routingPaths.ping },
    ],
  },
])
</script>

<template>
  <SectionNav :groups="groups"> </SectionNav>
</template>
