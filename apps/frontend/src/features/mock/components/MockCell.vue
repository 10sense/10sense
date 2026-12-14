<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { BTd, BTh } from 'bootstrap-vue-next'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import type { MockView } from '../types'

/** A cell of a page's table; the first one links to the row's drawer. */
defineProps<{ view: MockView; row: string[]; column: number; to?: RouteLocationRaw }>()
</script>

<template>
  <BTh
    v-if="column === 0"
    scope="row"
  >
    <StatusDot
      v-if="view.rowStatus"
      :status="view.rowStatus(row)"
    /><RowLink :to="to">{{ row[0] }}</RowLink>
  </BTh>
  <BTd v-else>{{ row[column] ?? '' }}</BTd>
</template>
