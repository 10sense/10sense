<script setup lang="ts">
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import Notice from '@/features/app/components/Notice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { createPath, firewallPaths } from '../../paths'
import { sampleSchedules } from '../mock'

// Schedules, laid out as the legacy firewall_schedule.php. The core API lacks
// it, so the list shows sample rows, which open nothing; Add opens the empty
// form.
</script>

<template>
  <TabPage no-api>
    <v-form-column>
      <Notice variant="secondary">{{ $t('firewall.settings.sample_rows') }}</Notice>
    </v-form-column>
    <TableContainer :empty="false">
      <template #empty>{{ $t('firewall.schedules.empty') }}</template>
      <ListTable
        :caption="$t('firewall.schedules.caption')"
        :rows="sampleSchedules"
        :row-key="(schedule) => schedule.name"
      >
        <template #header>
          <th scope="col">{{ $t('firewall.schedules.columns.name') }}</th>
          <th scope="col">{{ $t('firewall.schedules.columns.ranges') }}</th>
          <th scope="col">{{ $t('firewall.schedules.columns.description') }}</th>
        </template>
        <template #row="{ row }">
          <th scope="row">{{ row.name }}</th>
          <td>
            <span
              v-for="range in row.ranges"
              :key="range"
              class="d-block"
              >{{ range }}</span
            >
          </td>
          <td>{{ row.description }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(firewallPaths.settingsSchedules)">
          {{ $t('firewall.schedules.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabPage>
</template>
