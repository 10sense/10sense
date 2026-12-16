<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import { useCurrentId } from '@/features/app/composables/useCurrentId'
import { useMessage } from '@/lib/useMessage'
import StateNotice from '@/features/app/components/StateNotice.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { settingsPaths } from '../../paths'
import { useSnapshotsStore, type Snapshot } from '../../stores/backup/snapshots'
import { mdiPlus } from '@mdi/js'

const { t } = useTranslation()
const { render } = useMessage()
const store = useSnapshotsStore()

onMounted(() => void store.list.load())

const currentId = useCurrentId()
const detailPath = ({ id }: Snapshot) => `${settingsPaths.backupSnapshots}/edit/${id}`
const notice = computed(() =>
  store.supported === false
    ? { state: 'empty' as const, message: t('settings.backup.snapshots.unsupported') }
    : {}
)
</script>

<template>
  <SettingsPage
    page="backup"
    :error="store.list.error"
    :retry="store.list.load"
  >
    <template
      v-if="store.supported"
      #actions
    >
      <v-btn
        :to="`${settingsPaths.backupSnapshots}/create`"
        color="primary"
        variant="outlined"
        size="small"
      >
        <v-icon
          :icon="mdiPlus"
          class="me-2"
          aria-hidden="true"
        />
        {{ $t('settings.backup.snapshots.add') }}
      </v-btn>
    </template>

    <!-- Always mounted, for its live region. -->
    <StateNotice v-bind="notice" />
    <!-- Keyed by name: upstream gives snapshots created in the same second the same uuid. -->
    <ListTable
      v-if="store.supported !== false"
      :caption="$t('settings.backup.snapshots.caption')"
      :rows="store.list.rows"
      :row-key="(row) => row.name"
      :is-current="(row) => row.id === currentId"
      :to="detailPath"
      :loading="store.list.loading"
      :empty-text="store.list.error ? undefined : $t('settings.backup.snapshots.empty')"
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
  </SettingsPage>
</template>
