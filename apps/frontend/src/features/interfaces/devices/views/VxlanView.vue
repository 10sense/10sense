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
import { useVxlanStore } from '../stores/vxlan'

/** The VXLAN tunnels. */
const { list, apply } = useVxlanStore()
onMounted(() => void list.load())
</script>

<template>
  <TabbedPage
    page="tunnels"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('interfaces.tunnels.vxlan.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('interfaces.tunnels.vxlan.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(interfacesPaths.vxlan, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('interfaces.tunnels.vxlan.columns.device') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.tunnels.vxlan.columns.vni') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.tunnels.vxlan.columns.source_address') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.device }}</RowLink>
          </BTh>
          <BTd class="text-break">{{ row.vni }}</BTd>
          <BTd class="text-break">{{ row.sourceAddress }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(interfacesPaths.vxlan)">
          {{ $t('interfaces.tunnels.vxlan.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabbedPage>
</template>
