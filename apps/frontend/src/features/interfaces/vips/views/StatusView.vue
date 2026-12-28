<script setup lang="ts">
import { onMounted } from 'vue'
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import CarpControls from '../components/CarpControls.vue'
import { useVipStatusStore } from '../stores/vipStatus'
import { carpStateIcon } from '../carpState'

/** The CARP state of each address with a VHID, as Diagnostics' Virtual IPs status. */
const store = useVipStatusStore()
const { list } = store
onMounted(() => void list.load())
</script>

<template>
  <TabPage>
    <v-alert
      :model-value="store.message !== ''"
      color="warning"
      class="mb-3"
    >
      {{ store.message }}
    </v-alert>
    <TableContainer
      :error="list.error"
      :empty="list.empty"
    >
      <template #empty>{{ $t('interfaces.vips.status.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('interfaces.vips.status.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('interfaces.vips.status.columns.interface') }}</th>
          <th scope="col">{{ $t('interfaces.vips.status.columns.vhid') }}</th>
          <th scope="col">{{ $t('interfaces.vips.status.columns.address') }}</th>
          <th scope="col">{{ $t('interfaces.vips.status.columns.status') }}</th>
        </template>
        <template #row="{ row }">
          <th scope="row">{{ row.interfaceName }}</th>
          <td>{{ row.vhid }}</td>
          <td class="text-break">
            <IpAddressLabel
              :address="row.address"
              :context="addressContext('where-used', { interfaceName: row.interfaceName })"
            />
          </td>
          <td>
            <v-icon
              :icon="carpStateIcon(row.status).icon"
              :class="carpStateIcon(row.status).class"
              aria-hidden="true"
            />
            {{ row.statusText }}
          </td>
        </template>
      </ListTable>
    </TableContainer>
    <CarpControls class="mt-3" />
  </TabPage>
</template>
