<script setup lang="ts">
/** A row of `FilterField`s and switches above what they decide. */
defineSlots<{
  default(): unknown
  /** At the right end. */
  end?(): unknown
}>()
</script>

<template>
  <div class="d-flex flex-wrap align-items-end gap-3 mb-3">
    <slot />
    <div
      v-if="$slots.end"
      class="ms-auto"
    >
      <slot name="end" />
    </div>
  </div>
</template>
