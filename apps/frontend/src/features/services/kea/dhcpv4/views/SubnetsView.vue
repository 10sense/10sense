<script setup lang="ts">
import { onMounted } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import { formatList } from '@/lib/format'
import ServicePage from '../../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../../paths'
import { useKeaServiceStore } from '../../stores/service'
import Dhcpv4Gate from '../components/Dhcpv4Gate.vue'
import { useKeaSubnets4Store } from '../stores/subnets'

/** The subnets Kea hands out addresses in. */
const { list } = useKeaSubnets4Store()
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
      <template #empty>{{ $t('services.kea.dhcpv4.subnets.empty') }}</template>
      <ListTable
        :caption="$t('services.kea.dhcpv4.subnets.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.keaDhcpv4Subnets, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('services.kea.dhcpv4.subnets.columns.subnet') }}</th>
          <th scope="col">{{ $t('services.kea.dhcpv4.subnets.columns.description') }}</th>
          <th scope="col">{{ $t('services.kea.dhcpv4.subnets.columns.pools') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink :to="to">{{ row.subnet }}</RowLink>
          </th>
          <td>{{ row.description }}</td>
          <td>{{ formatList(row.pools) || '–' }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.keaDhcpv4Subnets)">
          {{ $t('services.kea.dhcpv4.subnets.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
