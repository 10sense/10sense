<script setup lang="ts">
/**
 * The frame of a Settings page of tabs, as their parent route (see
 * `PageFrame`): stays mounted from tab to tab.
 */
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import PageFrame from '@/features/app/components/PageFrame.vue'
import { settingsPages, type SettingsPageDef, type SettingsPageId } from '../pages'

const props = defineProps<{ page: SettingsPageId }>()

const { t } = useTranslation()
const def = computed<SettingsPageDef>(() => settingsPages[props.page])
const tabs = computed(() => def.value.tabs.map(({ labelKey, to }) => ({ label: t(labelKey), to })))
</script>

<template>
  <PageFrame
    :title="t(def.titleKey)"
    :views="def.viewsKey ? t(def.viewsKey) : ''"
    :tabs="tabs"
    :scope="`settings:${page}`"
  />
</template>
