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
import { useVipStore } from '../stores/vip'

/** The virtual IPs: IP aliases, CARP and proxy ARP addresses. */
const { list, apply } = useVipStore()
onMounted(() => void list.load())
</script>

<template>
  <TabbedPage
    page="vips"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('interfaces.vips.addresses.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('interfaces.vips.addresses.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(interfacesPaths.vipAddresses, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('interfaces.vips.addresses.columns.address') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.vips.addresses.columns.type') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.vips.addresses.columns.interface') }}</BTh>
          <BTh scope="col">{{ $t('interfaces.vips.addresses.columns.description') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.address }}</RowLink>
          </BTh>
          <BTd>{{ row.type }}</BTd>
          <BTd class="text-break">{{ row.interfaceName }}</BTd>
          <BTd class="text-break">{{ row.description }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(interfacesPaths.vipAddresses)">
          {{ $t('interfaces.vips.addresses.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabbedPage>
</template>
