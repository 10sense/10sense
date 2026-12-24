<script setup lang="ts">
import { onMounted } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import CheckMark from '@/features/app/components/table/CheckMark.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { createPath, editPath, interfacesPaths } from '../../paths'
import TabPage from '@/features/app/components/TabPage.vue'
import { useWirelessStore } from '../stores/wireless'

/** The wireless devices: the networks each adapter joins or offers. */
const { list } = useWirelessStore()
onMounted(() => void list.load())
</script>

<template>
  <TabPage
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('interfaces.wireless.devices.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('interfaces.wireless.devices.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(interfacesPaths.wirelessDevices, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('interfaces.wireless.devices.columns.device') }}</th>
          <th scope="col">{{ $t('interfaces.wireless.devices.columns.parent') }}</th>
          <th scope="col">{{ $t('interfaces.wireless.devices.columns.mode') }}</th>
          <th scope="col">{{ $t('interfaces.wireless.devices.columns.ssid') }}</th>
          <th scope="col">{{ $t('interfaces.wireless.devices.columns.common') }}</th>
          <th scope="col">{{ $t('interfaces.wireless.devices.columns.description') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink :to="to">{{ row.device }}</RowLink>
          </th>
          <td>{{ row.parent }}</td>
          <td>{{ row.mode }}</td>
          <td class="text-break">{{ row.ssid }}</td>
          <td><CheckMark :checked="row.common" /></td>
          <td class="text-break">{{ row.description }}</td>
        </template>
      </ListTable>
      <p class="text-medium-emphasis mt-3 mb-0">
        {{ $t('interfaces.wireless.devices.apply_note') }}
      </p>
      <template #add>
        <AddButton :to="createPath(interfacesPaths.wirelessDevices)">
          {{ $t('interfaces.wireless.devices.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabPage>
</template>
