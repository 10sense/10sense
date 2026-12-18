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
  <v-col
    tag="div"
    :cols="wide ? 12 : 6"
  >
    <dt class="text-body-small font-weight-regular text-medium-emphasis">{{ label }}</dt>
    <dd class="mb-0 text-break">
      <span
        v-if="empty"
        class="text-disabled"
        >–</span
      >
      <slot v-else />
    </dd>
  </v-col>
</template>
