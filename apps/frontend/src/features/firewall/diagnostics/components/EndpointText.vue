<script setup lang="ts">
import { portText, type Endpoint } from '@/features/app/endpoint'

/**
 * One end of a connection, `addr:port`: a line may break before the port, not
 * inside the address or the port, so a long IPv6 address wraps whole.
 */
defineProps<{ endpoint: Endpoint | null }>()
</script>

<template>
  <span
    v-if="endpoint"
    class="text-mono"
    ><span class="text-no-wrap">{{ endpoint.address }}</span
    ><wbr /><span class="text-no-wrap">{{ portText(endpoint) }}</span></span
  >
</template>
