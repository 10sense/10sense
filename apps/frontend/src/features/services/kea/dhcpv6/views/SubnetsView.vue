<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import { formatList } from '@/lib/format'
import ServicePage from '../../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../../paths'
import { useKeaServiceStore } from '../../stores/service'
import Dhcpv6Gate from '../components/Dhcpv6Gate.vue'
import { useKeaSubnets6Store } from '../stores/subnets'

/** The subnets Kea hands out addresses and prefixes in; a dynamic one follows its interface's prefix. */
const { list } = useKeaSubnets6Store()
const { apply, control } = useKeaServiceStore()
onMounted(() => void list.load())
useNetworkInterfaceColors(computed(() => list.rows.map((row) => row.interface)))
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
      <template #empty>{{ $t('services.kea.dhcpv6.subnets.empty') }}</template>
      <ListTable
        :caption="$t('services.kea.dhcpv6.subnets.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.keaDhcpv6Subnets, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('services.kea.dhcpv6.subnets.columns.subnet') }}</BTh>
          <BTh scope="col">{{ $t('services.kea.dhcpv6.subnets.columns.interface') }}</BTh>
          <BTh scope="col">{{ $t('services.kea.dhcpv6.subnets.columns.description') }}</BTh>
          <BTh scope="col">{{ $t('services.kea.dhcpv6.subnets.columns.pools') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{
              row.subnet || $t('services.kea.dhcpv6.subnets.dynamic')
            }}</RowLink>
          </BTh>
          <BTd>
            <InterfaceBadge
              v-if="row.interface"
              :name="row.interface"
            />
          </BTd>
          <BTd>{{ row.description }}</BTd>
          <BTd class="text-break">{{
            row.dynamicPrefix
              ? $t('services.kea.dhcpv6.subnets.dynamic')
              : formatList(row.pools) || '–'
          }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.keaDhcpv6Subnets)">
          {{ $t('services.kea.dhcpv6.subnets.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
