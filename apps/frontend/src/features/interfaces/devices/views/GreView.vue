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
import { useGreStore } from '../stores/gre'

/** The GRE tunnels. */
const { list, apply, addresses } = useGreStore()
onMounted(() => {
  void list.load()
  void addresses.load()
})

/** An interface or virtual IP by its name, an address as it is. */
const addressName = (value: string) =>
  addresses.data?.options.find((option) => option.value === value)?.label ?? value
</script>

<template>
  <TabbedPage
    page="tunnels"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('interfaces.tunnels.gre.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('interfaces.tunnels.gre.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(interfacesPaths.gre, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('interfaces.tunnels.gre.columns.device') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.tunnels.gre.columns.local_address') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.tunnels.gre.columns.remote_address') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.tunnels.gre.columns.description') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.device }}</RowLink>
          </BTh>
          <BTd class="text-break">{{ addressName(row.localAddress) }}</BTd>
          <BTd class="text-break">{{ row.remoteAddress }}</BTd>
          <BTd class="text-break">{{ row.description }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(interfacesPaths.gre)">
          {{ $t('interfaces.tunnels.gre.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabbedPage>
</template>
