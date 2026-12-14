<script setup lang="ts">
import { onMounted } from 'vue'
import { BLink } from 'bootstrap-vue-next'
import Notice from '@/features/settings/components/common/Notice.vue'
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
    <BLink :to="servicesPaths.idsSettings">{{
      $t('services.intrusion_detection.gate.settings')
    }}</BLink>
  </Notice>
</template>
