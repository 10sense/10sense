<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ServicePage from '../../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../../paths'
import { useKeaServiceStore } from '../../stores/service'
import Dhcpv4Gate from '../components/Dhcpv4Gate.vue'
import { useKeaOptions4Store } from '../stores/options'

/** Custom DHCP options, which subnets and reservations choose to send. */
const { list } = useKeaOptions4Store()
const { apply, control } = useKeaServiceStore()
onMounted(() => void list.load())
</script>

<template>
  <ServicePage
    page="keaDhcpv4"
    :control="control"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <Dhcpv4Gate records />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.kea.dhcpv4.options.empty') }}</template>
      <ListTable
        :caption="$t('services.kea.dhcpv4.options.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.keaDhcpv4Options, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('services.kea.dhcpv4.options.columns.description') }}</BTh>
          <BTh scope="col">{{ $t('services.kea.dhcpv4.options.columns.match_code') }}</BTh>
          <BTh scope="col">{{ $t('services.kea.dhcpv4.options.columns.match_data') }}</BTh>
          <BTh scope="col">{{ $t('services.kea.dhcpv4.options.columns.code') }}</BTh>
          <BTh scope="col">{{ $t('services.kea.dhcpv4.options.columns.data') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.description }}</RowLink>
          </BTh>
          <BTd>{{ row.matchCode || '–' }}</BTd>
          <BTd class="text-break">{{ row.matchData || '–' }}</BTd>
          <BTd>{{ row.code }}</BTd>
          <BTd class="text-break">{{ row.data }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.keaDhcpv4Options)">
          {{ $t('services.kea.dhcpv4.options.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
