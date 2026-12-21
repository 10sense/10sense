<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import StatisticsTree from '@/features/app/components/tree/StatisticsTree.vue'
import type { NetstatSection } from '../netstat'
import { useNetstatStore } from '../stores/netstat'

/** Upstream's Interfaces › Diagnostics › Netstat: one section of netstat's a tab, as a tree. */
defineProps<{ section: NetstatSection }>()
const store = useNetstatStore()
const { t } = useTranslation()
</script>

<template>
  <StatisticsTree
    :slice="store.sections[section]"
    :label="t(`interfaces.netstat.tabs.${section}`)"
  />
</template>
