<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import {
  faChartArea,
  faChartPie,
  faHeartPulse,
  faMagnifyingGlassChart,
  faRss,
} from '@fortawesome/free-solid-svg-icons'
import SectionNav from '@/features/app/components/SectionNav.vue'
import type { NavGroupDef } from '@/features/app/nav'
import { reportingPaths } from '../paths'

const { t } = useTranslation()

const groups = computed<NavGroupDef[]>(() => [
  {
    items: [
      { label: t('reporting.nav.traffic'), icon: faChartArea, to: reportingPaths.traffic },
      { label: t('reporting.nav.health'), icon: faHeartPulse, to: reportingPaths.health },
      {
        label: t('reporting.nav.insight'),
        icon: faMagnifyingGlassChart,
        to: reportingPaths.insight,
      },
      { label: t('reporting.nav.unbound'), icon: faChartPie, to: reportingPaths.unbound },
    ],
  },
  { items: [{ label: t('reporting.nav.netflow'), icon: faRss, to: reportingPaths.netflow }] },
])
</script>

<template>
  <SectionNav
    :label="$t('app.sections.reporting.label')"
    :groups="groups"
  />
</template>
