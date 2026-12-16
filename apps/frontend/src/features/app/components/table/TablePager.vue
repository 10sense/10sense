<script setup lang="ts">
import { computed } from 'vue'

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
const pages = computed(() => Math.max(1, Math.ceil(props.total / pageSize.value)))
</script>

<template>
  <div class="d-flex flex-wrap align-center ga-3 mt-3 text-body-medium">
    <span class="text-medium-emphasis">{{
      openTotal
        ? $t('common.row_range_open', { from, to })
        : $t('common.row_range', { from, to, total })
    }}</span>
    <v-select
      v-model="pageSize"
      :items="[10, 25, 50, 100]"
      :label="$t('common.rows_per_page')"
      class="page-size ms-auto"
      hide-details
    />
    <v-pagination
      v-model="page"
      :length="pages"
      :total-visible="7"
      size="small"
    />
  </div>
</template>

<style scoped>
.page-size {
  flex: 0 0 9rem;
}
</style>
