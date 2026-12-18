<script setup lang="ts">
import TableTools from './TableTools.vue'
import type { ColumnChoice } from './useColumns'

/**
 * The bar above a table: search and filters on the left; at the right, list-wide
 * tools such as `CsvImportExport` (`tools`), then `TableTools`. The spacer
 * pushes the tools to the right.
 */
defineProps<{ table?: ColumnChoice; refreshable?: boolean; loading?: boolean }>()
const emit = defineEmits<{ refresh: [] }>()
defineSlots<{ default?(): unknown; tools?(): unknown }>()
</script>

<template>
  <v-toolbar
    class="mb-2"
    color="transparent"
    density="compact"
    height="auto"
    flat
  >
    <div class="d-flex flex-wrap align-center ga-2 w-100">
      <slot />
      <div
        class="ms-auto"
        aria-hidden="true"
      />
      <slot name="tools" />
      <TableTools
        :table="table"
        :refreshable="refreshable"
        :loading="loading"
        @refresh="emit('refresh')"
      />
    </div>
  </v-toolbar>
</template>
