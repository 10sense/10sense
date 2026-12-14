<script setup lang="ts">
import { onMounted } from 'vue'
import { BLink } from 'bootstrap-vue-next'
import Notice from '@/features/settings/components/common/Notice.vue'
import { servicesPaths } from '../../../paths'
import { useKeaDhcpv6SettingsStore } from '../stores/settings'

/**
 * Says when DHCPv6 is turned off, or (on the tabs of records, `records`) when
 * Kea runs on a configuration file kept by hand, which leaves the records
 * unused. The tab shows all the same.
 */
defineProps<{ records?: boolean }>()

const settings = useKeaDhcpv6SettingsStore()
onMounted(() => {
  if (!settings.form.saved) void settings.form.load()
})
</script>

<template>
  <Notice
    v-if="settings.enabled === false"
    variant="warning"
  >
    {{ $t('services.kea.dhcpv6.gate.disabled') }}
    <BLink :to="servicesPaths.keaDhcpv6Settings">{{
      $t('services.kea.dhcpv6.gate.settings')
    }}</BLink>
  </Notice>
  <Notice
    v-if="records && settings.manual"
    variant="warning"
  >
    {{ $t('services.kea.dhcpv6.gate.manual') }}
  </Notice>
</template>
