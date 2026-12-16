<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import SectionNav from '@/features/app/components/SectionNav.vue'
import type { NavGroupDef } from '@/features/app/nav'
import { reportingPaths } from '../paths'
import { mdiChartAreaspline, mdiChartBoxOutline, mdiChartPie, mdiHeartPulse, mdiRss } from '@mdi/js'

const { t } = useTranslation()

const groups = computed<NavGroupDef[]>(() => [
  {
    items: [
      { label: t('reporting.nav.traffic'), icon: mdiChartAreaspline, to: reportingPaths.traffic },
      { label: t('reporting.nav.health'), icon: mdiHeartPulse, to: reportingPaths.health },
      {
        label: t('reporting.nav.insight'),
        icon: mdiChartBoxOutline,
        to: reportingPaths.insight,
      },
      { label: t('reporting.nav.unbound'), icon: mdiChartPie, to: reportingPaths.unbound },
    ],
  },
  { items: [{ label: t('reporting.nav.netflow'), icon: mdiRss, to: reportingPaths.netflow }] },
])
</script>

<template>
  <SectionNav :groups="groups" />
</template>
