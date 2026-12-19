<script setup lang="ts">
import { computed } from 'vue'
import { useSystemStatusStore } from '../../stores/systemStatusStore'

/** A status message that upstream shows above the page instead of in the list. */
const store = useSystemStatusStore()
const variant = computed(() => {
  const level = store.banner?.level
  return level === 'ERROR' ? 'error' : level === 'WARNING' ? 'warning' : 'info'
})
</script>

<template>
  <v-alert
    v-if="store.banner"
    :color="variant"
  >
    {{ store.banner.message }}
  </v-alert>
</template>
