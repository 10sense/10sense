<script setup lang="ts">
import { onMounted } from 'vue'
import { BLink } from 'bootstrap-vue-next'
import Notice from '@/features/settings/components/common/Notice.vue'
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
  >
    {{ $t('services.unbound.gate.disabled') }}
    <BLink :to="servicesPaths.unboundSettings">{{ $t('services.unbound.gate.settings') }}</BLink>
  </Notice>
</template>
