<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { createPath, editPath, interfacesPaths } from '../../paths'
import TabbedPage from '../../components/TabbedPage.vue'
import { useLaggStore } from '../stores/lagg'

/** The LAGG devices. */
const { list, apply } = useLaggStore()
onMounted(() => void list.load())
</script>

<template>
  <TabbedPage
    page="virtual"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('interfaces.devices.lagg.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('interfaces.devices.lagg.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(interfacesPaths.lagg, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('interfaces.devices.lagg.columns.device') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.devices.lagg.columns.members') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.devices.lagg.columns.protocol') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.device }}</RowLink>
          </BTh>
          <BTd class="text-break">{{ row.members.join(', ') }}</BTd>
          <BTd class="text-break">{{ row.protocol }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(interfacesPaths.lagg)">
          {{ $t('interfaces.devices.lagg.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabbedPage>
</template>
