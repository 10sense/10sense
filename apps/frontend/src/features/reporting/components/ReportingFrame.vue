<script setup lang="ts">
/**
 * The frame of a Reporting page of tabs, as their parent route (see
 * `PageFrame`): stays mounted from tab to tab.
 */
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import PageFrame from '@/features/app/components/PageFrame.vue'
import { reportingPages, type ReportingPageId } from '../pages'

const props = defineProps<{ page: ReportingPageId }>()

const { t } = useTranslation()
const def = computed(() => reportingPages[props.page])
const tabs = computed(() => def.value.tabs.map(({ labelKey, to }) => ({ label: t(labelKey), to })))
</script>

<template>
  <PageFrame
    :title="t(def.titleKey)"
    :views="t(def.viewsKey)"
    :tabs="tabs"
    :scope="`reporting:${page}`"
  />
</template>
