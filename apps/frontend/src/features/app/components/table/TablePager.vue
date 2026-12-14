<script setup lang="ts">
import { computed } from 'vue'
import { BFormSelect, BPagination } from 'bootstrap-vue-next'

/** Below a table: which rows are shown, how many per page, and the pages. */
const props = defineProps<{
  total: number
  /** The total is a lower bound, e.g. of a log read a page at a time: it is not shown. */
  openTotal?: boolean
}>()
/** Counts from 1. */
const page = defineModel<number>('page', { required: true })
const pageSize = defineModel<number>('pageSize', { required: true })

const from = computed(() => (props.total ? (page.value - 1) * pageSize.value + 1 : 0))
const to = computed(() => Math.min(props.total, page.value * pageSize.value))
</script>

<template>
  <div class="d-flex flex-wrap align-items-center gap-3 mt-3 small">
    <span class="text-body-secondary">{{
      openTotal
        ? $t('common.row_range_open', { from, to })
        : $t('common.row_range', { from, to, total })
    }}</span>
    <label class="d-flex align-items-center gap-2 ms-auto">
      {{ $t('common.rows_per_page') }}
      <BFormSelect
        v-model="pageSize"
        :options="[10, 25, 50, 100]"
        size="sm"
        class="w-auto"
      />
    </label>
    <BPagination
      v-model="page"
      :total-rows="total"
      :per-page="pageSize"
      size="sm"
      class="mb-0"
    />
  </div>
</template>
