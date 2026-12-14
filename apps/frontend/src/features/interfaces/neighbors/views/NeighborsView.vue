<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import TabbedPage from '../../components/TabbedPage.vue'
import { createPath, editPath, interfacesPaths } from '../../paths'
import { useNeighborStore } from '../stores/neighbor'

/**
 * The static ARP (IPv4) and NDP (IPv6) entries. Those that plugins add show
 * their origin and open no drawer, as upstream offers no commands for them.
 */
const { list, apply } = useNeighborStore()
onMounted(() => void list.load())
</script>

<template>
  <TabbedPage
    page="neighbors"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('interfaces.neighbors.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('interfaces.neighbors.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => (row.editable ? editPath(interfacesPaths.neighbors, row.id) : undefined)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('interfaces.neighbors.columns.mac') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.neighbors.columns.ip') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.neighbors.columns.description') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.neighbors.columns.origin') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.mac }}</RowLink>
          </BTh>
          <BTd>{{ row.ip }}</BTd>
          <BTd class="text-break">{{ row.description }}</BTd>
          <BTd>{{ row.origin }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(interfacesPaths.neighbors)">
          {{ $t('interfaces.neighbors.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabbedPage>
</template>
