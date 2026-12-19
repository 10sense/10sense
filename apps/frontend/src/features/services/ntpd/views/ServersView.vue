<script setup lang="ts">
import { onMounted } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import CheckMark from '@/features/app/components/table/CheckMark.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import { useNtpdServersStore } from '../stores/servers'

/** The time servers ntpd uses (upstream's table on services_ntpd.php); one opens in a drawer. */
const store = useNtpdServersStore()
const { list } = store
onMounted(() => void list.load())
</script>

<template>
  <ServicePage
    page="networkTime"
    :error="store.missing ? undefined : list.error"
    :retry="list.load"
    :no-api="store.missing"
  >
    <TableContainer
      v-if="!store.missing"
      :empty="list.empty"
    >
      <template #empty>
        <h3 class="text-title-large">{{ $t('services.network_time.servers.empty') }}</h3>
        <p>{{ $t('services.network_time.servers.notice') }}</p>
      </template>
      <ListTable
        :caption="$t('services.network_time.servers.caption')"
        :rows="list.rows"
        :row-key="(row) => row.host"
        :row-enabled="(row) => row.noselect !== '1'"
        :to="(row) => editPath(servicesPaths.networkTimeServers, row.host)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col"></th>
          <th scope="col">{{ $t('services.network_time.servers.columns.pool') }}</th>
          <th scope="col">{{ $t('services.network_time.servers.columns.iburst') }}</th>
          <th scope="col">{{ $t('services.network_time.servers.columns.noselect') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink
              :to="to"
              :faded="row.noselect === '1'"
            >
              <code>{{ row.host }}</code>
              <v-badge
                v-if="row.prefer === '1'"
                color="primary"
                :content="$t('services.network_time.servers.columns.prefer')"
                inline
              />
            </RowLink>
          </th>
          <td><CheckMark :checked="row.pool === '1'" /></td>
          <td><CheckMark :checked="row.iburst === '1'" /></td>
          <td><CheckMark :checked="row.noselect === '1'" /></td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.networkTimeServers)">
          {{ $t('services.network_time.servers.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
