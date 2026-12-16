<script setup lang="ts">
import { onMounted } from 'vue'
import Notice from '@/features/app/components/Notice.vue'
import { servicesPaths } from '../../paths'
import { useUnboundServiceStore } from '../stores/service'

/**
 * Says when Unbound is turned off: what the tab configures does nothing until it
 * is enabled in Settings. The tab shows all the same.
 */
const { status } = useUnboundServiceStore()
onMounted(() => void status.load())
</script>

<template>
  <Notice
    v-if="status.data === 'disabled'"
    variant="warning"
    class="mb-4"
  >
    {{ $t('services.unbound.gate.disabled') }}
    <router-link :to="servicesPaths.unboundSettings">{{
      $t('services.unbound.gate.settings')
    }}</router-link>
  </Notice>
</template>
