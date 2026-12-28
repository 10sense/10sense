<script setup lang="ts">
import { onMounted } from 'vue'
import { servicesPaths } from '../../paths'
import { useUnboundServiceStore } from '../stores/service'

/**
 * Says when Unbound is turned off: what the tab configures does nothing until it
 * is enabled in Settings. The tab shows all the same. Not when the status could
 * not be read: a "disabled" from before may no longer be true.
 */
const { status } = useUnboundServiceStore()
onMounted(() => void status.load())
</script>

<template>
  <v-service-gate
    v-if="!status.error && status.data === 'disabled'"
    class="mb-4"
  >
    {{ $t('services.unbound.gate.disabled') }}
    <router-link :to="servicesPaths.unboundSettings">{{
      $t('services.unbound.gate.settings')
    }}</router-link>
  </v-service-gate>
</template>
