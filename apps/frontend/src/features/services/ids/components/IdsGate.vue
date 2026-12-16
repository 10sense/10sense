<script setup lang="ts">
import { onMounted } from 'vue'
import Notice from '@/features/app/components/Notice.vue'
import { servicesPaths } from '../../paths'
import { useIdsSettingsStore } from '../stores/settings'

/** Says when intrusion detection is turned off. The tab shows all the same. */
const settings = useIdsSettingsStore()
onMounted(() => {
  if (!settings.form.saved) void settings.form.load()
})
</script>

<template>
  <Notice
    v-if="settings.enabled === false"
    variant="warning"
  >
    {{ $t('services.intrusion_detection.gate.disabled') }}
    <router-link :to="servicesPaths.idsSettings">{{
      $t('services.intrusion_detection.gate.settings')
    }}</router-link>
  </Notice>
</template>
