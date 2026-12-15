<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import MemoryValue from '../../components/activity/MemoryValue.vue'
import MemoryZonesTable from '../../components/activity/MemoryZonesTable.vue'
import { memoryText } from '../../components/activity/formatMemory'
import InfoList from '../../components/common/InfoList.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useMemoryStore } from '../../stores/activity/memory'

/**
 * The kernel's memory: the totals, the malloc types (each with a drawer) and
 * the UMA zones. Loaded when the tab opens and again on Refresh only; a reload
 * keeps the rows on screen. Nothing but the table is shown before the first
 * load has answered.
 */
const store = useMemoryStore()
const { list } = store

onMounted(() => void list.load())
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
      :title="$t('settings.activity.statistics.sections.totals')"
      :description="$t('settings.activity.statistics.intro')"
    >
      <template #info>
        <InfoList
          :items="[
            [
              $t('settings.activity.statistics.totals.types'),
              memoryText(store.totals.types, 'bytes'),
            ],
            [
              $t('settings.activity.statistics.totals.zones'),
              memoryText(store.totals.zones, 'bytes'),
            ],
          ]"
        />
      </template>
    </SettingsCard>
    <ListTable
      :caption="$t('settings.activity.statistics.caption')"
      :rows="list.rows"
      :row-key="(row) => row.id"
      :to="(row) => editPath(settingsPaths.activityStatistics, row.id)"
      :loading="list.loading"
      :empty-text="store.isLoaded ? $t('settings.activity.statistics.empty') : undefined"
    >
      <template #header>
        <BTh scope="col">{{ $t('settings.activity.statistics.columns.type') }}</BTh>
        <BTh scope="col">{{ $t('settings.activity.statistics.columns.in_use') }}</BTh>
        <BTh scope="col">{{ $t('settings.activity.statistics.columns.requests') }}</BTh>
      </template>
      <template #row="{ row, to }">
        <BTh scope="row">
          <!-- A type without a name still needs a text for its link. -->
          <RowLink :to="to">{{ row.name || '–' }}</RowLink>
        </BTh>
        <BTd><MemoryValue :value="row.inUse" /></BTd>
        <BTd><MemoryValue :value="row.requests" /></BTd>
      </template>
    </ListTable>
    <MemoryZonesTable v-if="store.isLoaded" />
  </SettingsPage>
</template>
