<script setup lang="ts">
/**
 * The frame of an Interfaces page of tabs, as their parent route (see
 * `PageFrame`): stays mounted from tab to tab, with the controls of the
 * page's service if it has one.
 */
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import PageFrame from '@/features/app/components/PageFrame.vue'
import ServiceControls from '@/features/app/components/ServiceControls.vue'
import type { ServiceControlSlice } from '@/store/slices'
import { useHostwatchServiceStore } from '../hostwatch/stores/service'
import { tabbedPages, type TabbedPageId } from '../pages'

const props = defineProps<{ page: TabbedPageId }>()

/** Start, stop and restart of each page's service, next to the title. */
const controls: Partial<Record<TabbedPageId, () => ServiceControlSlice>> = {
  hostwatch: () => useHostwatchServiceStore().control,
}
// A route's page is fixed: another page has a frame of its own (`framePerPage`).
const control = controls[props.page]?.()

const { t } = useTranslation()
const def = computed(() => tabbedPages[props.page])
const views = computed(() => ('viewsKey' in def.value ? t(def.value.viewsKey) : ''))
const tabs = computed(() => def.value.tabs.map(({ labelKey, to }) => ({ label: t(labelKey), to })))
</script>

<template>
  <PageFrame
    :title="t(def.titleKey)"
    :views="views"
    :tabs="tabs"
    :scope="`interfaces:${page}`"
  >
    <template
      v-if="control"
      #controls
    >
      <ServiceControls :control="control" />
    </template>
  </PageFrame>
</template>
