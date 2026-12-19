<script setup lang="ts">
import { inject } from 'vue'
import { factColumnsKey } from './facts'

/** One fact of a `FactList`; a faded dash when it has no value. */
defineProps<{
  label: string
  /** Takes the whole row, e.g. for addresses and keys. */
  wide?: boolean
  /** It has no value. */
  empty?: boolean
}>()
defineSlots<{ default?(): unknown }>()
const columns = inject(factColumnsKey, 2)
</script>

<template>
  <v-col :cols="wide ? columns : 1">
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
