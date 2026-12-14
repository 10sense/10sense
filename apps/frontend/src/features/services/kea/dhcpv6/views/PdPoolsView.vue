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
import Dhcpv6Gate from '../components/Dhcpv6Gate.vue'
import { useKeaPdPoolsStore } from '../stores/pdPools'

/**
 * Prefix delegation pools: the prefixes Kea hands out to routers. One with no
 * prefix of its own delegates from its subnet's dynamic prefix.
 */
const { list } = useKeaPdPoolsStore()
const { apply, control } = useKeaServiceStore()
onMounted(() => void list.load())
</script>

<template>
  <ServicePage
    page="keaDhcpv6"
    :control="control"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <Dhcpv6Gate records />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.kea.dhcpv6.pd_pools.empty') }}</template>
      <ListTable
        :caption="$t('services.kea.dhcpv6.pd_pools.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.keaDhcpv6PdPools, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('services.kea.dhcpv6.pd_pools.columns.prefix') }}</BTh>
          <BTh scope="col">{{ $t('services.kea.dhcpv6.pd_pools.columns.subnet') }}</BTh>
          <BTh scope="col">{{ $t('services.kea.dhcpv6.pd_pools.columns.prefix_len') }}</BTh>
          <BTh scope="col">{{ $t('services.kea.dhcpv6.pd_pools.columns.delegated_len') }}</BTh>
          <BTh scope="col">{{ $t('services.kea.dhcpv6.pd_pools.columns.description') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{
              row.prefix || $t('services.kea.dhcpv6.pd_pools.dynamic')
            }}</RowLink>
          </BTh>
          <BTd class="text-break">{{ row.subnet }}</BTd>
          <BTd>{{ row.prefixLength || '–' }}</BTd>
          <BTd>{{ row.delegatedLength }}</BTd>
          <BTd>{{ row.description }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.keaDhcpv6PdPools)">
          {{ $t('services.kea.dhcpv6.pd_pools.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
