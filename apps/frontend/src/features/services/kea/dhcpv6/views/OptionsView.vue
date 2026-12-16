<script setup lang="ts">
import { onMounted } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ServicePage from '../../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../../paths'
import { useKeaServiceStore } from '../../stores/service'
import Dhcpv6Gate from '../components/Dhcpv6Gate.vue'
import { useKeaOptions6Store } from '../stores/options'

/** Custom DHCP options, which subnets and reservations choose to send. */
const { list } = useKeaOptions6Store()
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
      <template #empty>{{ $t('services.kea.dhcpv6.options.empty') }}</template>
      <ListTable
        :caption="$t('services.kea.dhcpv6.options.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.keaDhcpv6Options, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('services.kea.dhcpv6.options.columns.description') }}</th>
          <th scope="col">{{ $t('services.kea.dhcpv6.options.columns.match_code') }}</th>
          <th scope="col">{{ $t('services.kea.dhcpv6.options.columns.match_data') }}</th>
          <th scope="col">{{ $t('services.kea.dhcpv6.options.columns.code') }}</th>
          <th scope="col">{{ $t('services.kea.dhcpv6.options.columns.data') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink :to="to">{{ row.description || $t('app.table.no_description') }}</RowLink>
          </th>
          <td>{{ row.matchCode || '–' }}</td>
          <td class="text-break">{{ row.matchData || '–' }}</td>
          <td>{{ row.code }}</td>
          <td class="text-break">{{ row.data }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.keaDhcpv6Options)">
          {{ $t('services.kea.dhcpv6.options.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
