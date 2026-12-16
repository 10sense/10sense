<script setup lang="ts">
/** One fact of a `FactList`; a faded dash when it has no value. */
defineProps<{
  label: string
  /** Takes the whole row, e.g. for addresses and keys. */
  wide?: boolean
  /** It has no value. */
  empty?: boolean
}>()
defineSlots<{ default?(): unknown }>()
</script>

<template>
  <div :class="{ wide }">
    <dt class="text-body-small font-weight-regular text-medium-emphasis">{{ label }}</dt>
    <dd class="mb-0 text-break">
      <span
        v-if="empty"
        class="text-disabled"
        >–</span
      >
      <slot v-else />
    </dd>
  </div>
</template>

<style scoped>
.wide {
  grid-column: 1 / -1;
}
</style>
