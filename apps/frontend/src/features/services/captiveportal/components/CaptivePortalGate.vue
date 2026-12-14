<script setup lang="ts">
import { onMounted } from 'vue'
import { BLink } from 'bootstrap-vue-next'
import Notice from '@/features/settings/components/common/Notice.vue'
import { servicesPaths } from '../../paths'
import { useCaptivePortalZonesStore } from '../stores/zones'

/**
 * Says when no zone is enabled: the captive portal then does not run. It has
 * no setting of its own to turn it on. The tab shows all the same.
 */
const zones = useCaptivePortalZonesStore()
onMounted(() => {
  if (zones.list.empty === null && !zones.list.loading) void zones.list.load()
})
</script>

<template>
  <Notice
    v-if="zones.anyEnabled === false"
    variant="warning"
  >
    {{ $t('services.captive_portal.gate.disabled') }}
    <BLink :to="servicesPaths.captivePortalZones">{{
      $t('services.captive_portal.gate.zones')
    }}</BLink>
  </Notice>
</template>
