<script setup lang="ts">
import {
  faCodeBranch,
  faDoorOpen,
  faLayerGroup,
  faMapSigns,
  faSatelliteDish,
  faShoePrints,
} from '@fortawesome/free-solid-svg-icons'
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import SectionNav from '@/features/app/components/SectionNav.vue'
import type { NavGroupDef } from '@/features/app/nav'
import { routingPaths } from '../paths'

const { t } = useTranslation()

// Static tier 1 for the mock. Items without `to` render disabled.
const groups = computed<NavGroupDef[]>(() => [
  {
    items: [
      { label: t('routing.nav.routes'), icon: faMapSigns, to: routingPaths.routes },
      { label: t('routing.nav.gateways'), icon: faDoorOpen, to: routingPaths.gateways },
      {
        label: t('routing.nav.gateway_groups'),
        icon: faLayerGroup,
        to: routingPaths.gatewayGroups,
      },
      { label: t('routing.nav.policy_routing'), icon: faCodeBranch },
    ],
  },
  {
    heading: t('routing.nav.diagnostics'),
    items: [
      { label: t('routing.nav.trace_route'), icon: faShoePrints, to: routingPaths.traceRoute },
      { label: t('routing.nav.ping'), icon: faSatelliteDish, to: routingPaths.ping },
    ],
  },
])
</script>

<template>
  <SectionNav
    :label="$t('app.sections.routing.label')"
    :groups="groups"
  >
  </SectionNav>
</template>
