<script setup lang="ts">
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'

/** "Create new …" link under a list. The slot is the visible label. */
defineProps<{ to: string }>()
</script>

<template>
  <RouterLink
    :to="to"
    class="btn btn-sm btn-outline-primary mt-3"
  >
    <FontAwesomeIcon
      :icon="faPlus"
      class="me-2"
      aria-hidden="true"
    />
    <slot />
  </RouterLink>
</template>
