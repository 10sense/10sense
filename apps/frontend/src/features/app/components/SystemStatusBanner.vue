<script setup lang="ts">
import { computed } from 'vue'
import { BAlert } from 'bootstrap-vue-next'
import { useSystemStatusStore } from '../stores/systemStatusStore'

/** A status message that upstream shows above the page instead of in the list. */
const store = useSystemStatusStore()
const variant = computed(() => {
  const level = store.banner?.level
  return level === 'ERROR' ? 'danger' : level === 'WARNING' ? 'warning' : 'info'
})
</script>

<template>
  <!-- bootstrap-vue-next 1.5.0 bug: BAlert always sets tabindex="0". -->
  <BAlert
    :model-value="!!store.banner"
    :variant="variant"
  >
    {{ store.banner?.message }}
  </BAlert>
</template>
