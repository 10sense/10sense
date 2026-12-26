<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import { useCurrentId } from '@/features/app/composables/useCurrentId'
import { useMessage } from '@/lib/useMessage'
import StateNotice from '@/features/app/components/StateNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { settingsPaths } from '../../paths'
import { useSnapshotsStore, type Snapshot } from '../stores/snapshots'

const { t } = useTranslation()
const { render } = useMessage()
const store = useSnapshotsStore()

onMounted(() => void store.list.load())

const currentId = useCurrentId()
const detailPath = ({ id }: Snapshot) => `${settingsPaths.backupSnapshots}/edit/${id}`
/** Not while asking again has failed: then that is said. */
const isUnsupported = computed(() => store.supported === false && !store.list.error)
const notice = computed(() =>
  isUnsupported.value
    ? { state: 'empty' as const, message: t('settings.backup.snapshots.unsupported') }
    : {}
)
</script>

<template>
  <TabPage>
    <!-- Always mounted, for its live region. -->
    <StateNotice v-bind="notice" />
    <TableContainer
      v-if="!isUnsupported"
      :empty="store.list.empty"
      :error="store.list.error"
    >
      <template #empty>{{ $t('settings.backup.snapshots.empty') }}</template>
      <!-- Keyed by name: upstream gives snapshots created in the same second the same uuid. -->
      <ListTable
        :caption="$t('settings.backup.snapshots.caption')"
        :rows="store.list.rows"
        :row-key="(row) => row.name"
        :is-current="(row) => row.id === currentId"
        :to="detailPath"
        :loading="store.list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('settings.backup.snapshots.columns.name') }}</th>
          <th scope="col">{{ $t('settings.backup.snapshots.columns.active') }}</th>
          <th scope="col">{{ $t('settings.backup.snapshots.columns.size') }}</th>
          <th scope="col">{{ $t('settings.backup.snapshots.columns.created') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </th>
          <td>{{ render(row.active) }}</td>
          <td>{{ row.size }}</td>
          <td>{{ $t('settings.backup.snapshots.created_at', { time: row.created }) }}</td>
        </template>
      </ListTable>
    </TableContainer>
  </TabPage>
</template>
