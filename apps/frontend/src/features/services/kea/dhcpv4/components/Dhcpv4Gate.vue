<script setup lang="ts">
import { onMounted } from 'vue'
import { BLink } from 'bootstrap-vue-next'
import Notice from '@/features/settings/components/common/Notice.vue'
import { servicesPaths } from '../../../paths'
import { useKeaDhcpv4SettingsStore } from '../stores/settings'

/**
 * Says when DHCPv4 is turned off, or (on the tabs of records, `records`) when
 * Kea runs on a configuration file kept by hand, which leaves the records
 * unused. The tab shows all the same.
 */
defineProps<{ records?: boolean }>()

const settings = useKeaDhcpv4SettingsStore()
onMounted(() => {
  if (!settings.form.saved) void settings.form.load()
})
</script>

<template>
  <Notice
    v-if="settings.enabled === false"
    variant="warning"
  >
    {{ $t('services.kea.dhcpv4.gate.disabled') }}
    <BLink :to="servicesPaths.keaDhcpv4Settings">{{
      $t('services.kea.dhcpv4.gate.settings')
    }}</BLink>
  </Notice>
  <Notice
    v-if="records && settings.manual"
    variant="warning"
  >
    {{ $t('services.kea.dhcpv4.gate.manual') }}
  </Notice>
</template>
