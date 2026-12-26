<script setup lang="ts">
import { computed, onMounted } from 'vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import OutputBlock from '../../components/OutputBlock.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useProcessesStore } from '../stores/processes'

/**
 * The threads on the firewall, with the summary of `top`. Loaded when the tab
 * opens and again on Refresh only; a reload keeps the rows on screen.
 */
const store = useProcessesStore()
const { list } = store

onMounted(() => void list.load())

const summary = computed(() => store.summary.join('\n'))
</script>

<template>
  <TabPage
    :error="list.error"
    :retry="list.load"
  >
    <v-form-column class="default-form-width">
      <SectionCard
        v-if="store.isLoaded"
        :title="$t('settings.activity.processes.sections.summary')"
      >
        <template #info>
          <OutputBlock
            :label="$t('settings.activity.processes.summary_label')"
            :text="summary"
          />
        </template>
      </SectionCard>
    </v-form-column>
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('settings.activity.processes.empty') }}</template>
      <ListTable
        :caption="$t('settings.activity.processes.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(settingsPaths.activityProcesses, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('settings.activity.processes.columns.pid') }}</th>
          <th scope="col">{{ $t('settings.activity.processes.columns.user') }}</th>
          <th scope="col">{{ $t('settings.activity.processes.columns.cpu') }}</th>
          <th scope="col">{{ $t('settings.activity.processes.columns.command') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <!-- A thread that started after procstat ran has no PID; the link needs a text. -->
            <RowLink :to="to">{{ row.pid || '–' }}</RowLink>
          </th>
          <td>{{ row.user }}</td>
          <td>{{ row.cpu }}</td>
          <td class="text-break">{{ row.command }}</td>
        </template>
      </ListTable>
    </TableContainer>
  </TabPage>
</template>
