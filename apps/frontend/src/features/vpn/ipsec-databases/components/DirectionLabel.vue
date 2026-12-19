<script setup lang="ts">
import { computed } from 'vue'
import { mdiArrowLeft, mdiArrowRight } from '@mdi/js'

/** Which way a security policy applies: into or out of the firewall. */
const props = defineProps<{ direction: string }>()

const known = computed(() => props.direction === 'in' || props.direction === 'out')
</script>

<template>
  <span
    v-if="known"
    class="text-no-wrap"
  >
    <v-icon
      :icon="direction === 'out' ? mdiArrowRight : mdiArrowLeft"
      size="small"
      class="me-1"
    />{{ $t(`vpn.ipsec_databases.spd.directions.${direction as 'in' | 'out'}`) }}
  </span>
  <template v-else>{{ direction || '–' }}</template>
</template>
