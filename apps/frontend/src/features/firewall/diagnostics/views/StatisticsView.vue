<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import StatisticsTree from '@/features/app/components/tree/StatisticsTree.vue'
import type { StatisticsSection } from '../statistics'
import { useStatisticsStore } from '../stores/statistics'

/** Upstream's Diagnostics › Statistics: one section of pf's statistics a tab, as a tree. */
defineProps<{ section: StatisticsSection }>()
const store = useStatisticsStore()
const { t } = useTranslation()
</script>

<template>
  <StatisticsTree
    :slice="store.sections[section]"
    :label="t(`firewall.diagnostics.statistics.tabs.${section}`)"
  />
</template>
