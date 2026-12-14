<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import PanelTabs from '@/features/app/components/panel/PanelTabs.vue'
import type { PanelTabDef } from '@/features/app/nav'
import { settingsPages, type SettingsPageId, type SettingsPageDef } from '../pages'

/** A page's tab bar; nothing on a page without tabs. The tabs are in `pages.ts`. */
const props = defineProps<{ page: SettingsPageId }>()

const { t } = useTranslation()
const definition = computed<SettingsPageDef>(() => settingsPages[props.page])
const tabs = computed<PanelTabDef[]>(() =>
  definition.value.tabs.map(({ labelKey, to }) => ({ label: t(labelKey), to }))
)
</script>

<template>
  <PanelTabs
    v-if="definition.viewsKey"
    :label="$t(definition.viewsKey)"
    :tabs="tabs"
  />
</template>
