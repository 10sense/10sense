<script setup lang="ts">
import { onMounted } from 'vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import MemoryValue from '../components/MemoryValue.vue'
import MemoryZonesTable from '../components/MemoryZonesTable.vue'
import { memoryText } from '../components/formatMemory'
import InfoList from '../../components/InfoList.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useMemoryStore } from '../stores/memory'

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
  <TabPage>
    <v-form-column class="default-form-width">
      <SectionCard
        v-if="store.isLoaded && !list.error"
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
      </SectionCard>
    </v-form-column>
    <TableContainer
      :error="list.error"
      :empty="list.empty"
    >
      <template #empty>{{ $t('settings.activity.statistics.empty') }}</template>
      <ListTable
        :caption="$t('settings.activity.statistics.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(settingsPaths.activityStatistics, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('settings.activity.statistics.columns.type') }}</th>
          <th scope="col">{{ $t('settings.activity.statistics.columns.in_use') }}</th>
          <th scope="col">{{ $t('settings.activity.statistics.columns.requests') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <!-- A type without a name still needs a text for its link. -->
            <RowLink :to="to">{{ row.name || '–' }}</RowLink>
          </th>
          <td><MemoryValue :value="row.inUse" /></td>
          <td><MemoryValue :value="row.requests" /></td>
        </template>
      </ListTable>
    </TableContainer>
    <MemoryZonesTable v-if="store.isLoaded && !list.error" />
  </TabPage>
</template>
