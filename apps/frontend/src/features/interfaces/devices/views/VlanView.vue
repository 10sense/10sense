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
import { useVlanStore } from '../stores/vlan'

/** The VLAN devices. */
const { list, apply } = useVlanStore()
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
      <template #empty>{{ $t('interfaces.devices.vlan.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('interfaces.devices.vlan.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(interfacesPaths.vlan, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('interfaces.devices.vlan.columns.device') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.devices.vlan.columns.parent') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.devices.vlan.columns.tag') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.devices.vlan.columns.description') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.device }}</RowLink>
          </BTh>
          <BTd class="text-break">{{ row.parent }}</BTd>
          <BTd class="text-break">{{ row.tag }}</BTd>
          <BTd class="text-break">{{ row.description }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(interfacesPaths.vlan)">
          {{ $t('interfaces.devices.vlan.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabbedPage>
</template>
