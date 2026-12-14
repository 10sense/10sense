<script setup lang="ts" generic="T extends object">
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import ColumnPicker from './ColumnPicker.vue'
import type { DataTableState } from './useDataTable'

/**
 * The buttons at the right end of the bar above a table: the column picker,
 * given a `table`, and the refresh button, if `refreshable`.
 */
defineProps<{ table?: DataTableState<T>; refreshable?: boolean; loading?: boolean }>()
const emit = defineEmits<{ refresh: [] }>()
</script>

<template>
  <div class="d-flex gap-2">
    <ColumnPicker
      v-if="table"
      :columns="table.columns"
      :is-default="table.isDefault"
      @toggle="table.toggleColumn"
      @reset="table.resetColumns"
    />
    <RefreshButton
      v-if="refreshable"
      :loading="loading"
      @click="emit('refresh')"
    />
  </div>
</template>
