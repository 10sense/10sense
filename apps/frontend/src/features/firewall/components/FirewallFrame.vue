<script setup lang="ts">
/**
 * The frame of a Firewall page of tabs, as their parent route (see
 * `PageFrame`): stays mounted from tab to tab.
 */
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import PageFrame from '@/features/app/components/PageFrame.vue'
import { firewallPages, type FirewallPageDef, type FirewallPageId } from '../pages'

const props = defineProps<{ page: FirewallPageId }>()

const { t } = useTranslation()
const def = computed<FirewallPageDef>(() => firewallPages[props.page])
const tabs = computed(() => def.value.tabs.map(({ labelKey, to }) => ({ label: t(labelKey), to })))
</script>

<template>
  <PageFrame
    :title="t(def.titleKey)"
    :views="def.viewsKey ? t(def.viewsKey) : ''"
    :tabs="tabs"
  />
</template>
