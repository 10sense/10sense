<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import OutputBlock from '../../components/common/OutputBlock.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useProcessesStore } from '../../stores/activity/processes'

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
  <SettingsPage
    page="activity"
    :error="list.error"
    :retry="list.load"
  >
    <template #actions>
      <RefreshButton
        :loading="list.loading"
        @click="list.load()"
      />
    </template>
    <SettingsCard
      v-if="store.isLoaded"
      :title="$t('settings.activity.processes.sections.summary')"
    >
      <template #info>
        <OutputBlock
          :label="$t('settings.activity.processes.summary_label')"
          :text="summary"
        />
      </template>
    </SettingsCard>
    <ListTable
      :caption="$t('settings.activity.processes.caption')"
      :rows="list.rows"
      :row-key="(row) => row.id"
      :to="(row) => editPath(settingsPaths.activityProcesses, row.id)"
      :loading="list.loading"
      :empty-text="store.isLoaded ? $t('settings.activity.processes.empty') : undefined"
    >
      <template #header>
        <BTh scope="col">{{ $t('settings.activity.processes.columns.pid') }}</BTh>
        <BTh scope="col">{{ $t('settings.activity.processes.columns.user') }}</BTh>
        <BTh scope="col">{{ $t('settings.activity.processes.columns.cpu') }}</BTh>
        <BTh scope="col">{{ $t('settings.activity.processes.columns.command') }}</BTh>
      </template>
      <template #row="{ row, to }">
        <BTh scope="row">
          <!-- A thread that started after procstat ran has no PID; the link needs a text. -->
          <RowLink :to="to">{{ row.pid || '–' }}</RowLink>
        </BTh>
        <BTd>{{ row.user }}</BTd>
        <BTd>{{ row.cpu }}</BTd>
        <BTd class="text-break">{{ row.command }}</BTd>
      </template>
    </ListTable>
  </SettingsPage>
</template>
