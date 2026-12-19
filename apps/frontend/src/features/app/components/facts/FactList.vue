<script setup lang="ts">
import { provide } from 'vue'
import { factColumnsKey } from './facts'

/** The facts of a record, in a detail view: in columns, `FactItem`s inside. */
const { columns = 2 } = defineProps<{ columns?: number }>()
defineSlots<{ default(): unknown }>()
provide(factColumnsKey, columns)
</script>

<template>
  <v-row
    tag="dl"
    :size="columns"
    :gap="[16, 12]"
    class="mb-0"
  >
    <slot />
  </v-row>
</template>
