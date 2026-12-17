<script setup lang="ts">
/**
 * The frame of a VPN page of tabs, as their parent route (see `PageFrame`):
 * stays mounted from tab to tab.
 */
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import PageFrame from '@/features/app/components/PageFrame.vue'
import { vpnPages, type VpnPageId } from '../pages'

const props = defineProps<{ page: VpnPageId }>()

const { t } = useTranslation()
const def = computed(() => vpnPages[props.page])
const tabs = computed(() =>
  def.value.tabs.map(({ labelKey, to }) => ({ label: t(labelKey), to: to as string }))
)
</script>

<template>
  <PageFrame
    :title="t(def.titleKey)"
    :views="t(def.viewsKey)"
    :tabs="tabs"
    :scope="`vpn:${page}`"
  />
</template>
