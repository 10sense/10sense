<script setup lang="ts">
import TableTools from './TableTools.vue'
import type { ColumnChoice } from './useColumns'

/**
 * The bar above a table: search and filters on the left; at the right, list-wide
 * tools such as `ImportExport` (`tools`), then `TableTools`. The spacer
 * pushes the tools to the right.
 */
defineProps<{ table?: ColumnChoice; refreshable?: boolean; loading?: boolean }>()
const emit = defineEmits<{ refresh: [] }>()
/** Given one, the refresh button is a split button that also turns auto refresh on and off. */
const autoRefresh = defineModel<boolean | undefined>('autoRefresh', { default: undefined })
defineSlots<{ default?(): unknown; tools?(): unknown }>()
</script>

<template>
  <!-- The toolbar's content hides its overflow, which would clip the fields'
       shadows: the row has room around them, and the toolbar reaches out by
       as much (mx-n1), so the fields still line up with the table. -->
  <div class="mx-n1 mb-1">
    <v-toolbar
      color="transparent"
      density="compact"
      height="auto"
      flat
    >
      <div class="d-flex flex-wrap align-center ga-2 w-100 pa-1">
        <slot />
        <div
          class="ms-auto"
          aria-hidden="true"
        />
        <slot name="tools" />
        <TableTools
          v-model:auto-refresh="autoRefresh"
          :table="table"
          :refreshable="refreshable"
          :loading="loading"
          @refresh="emit('refresh')"
        />
      </div>
    </v-toolbar>
  </div>
</template>
