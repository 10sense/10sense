<script setup lang="ts">
import { onMounted } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useTunablesStore } from '../stores/tunables'
import { mdiCog } from '@mdi/js'

const store = useTunablesStore()
onMounted(() => void store.list.load())
</script>

<template>
  <SettingsPage
    page="hardware"
    :error="store.list.error"
    :retry="store.list.load"
  >
    <TableContainer :empty="store.list.empty">
      <template #empty>{{ $t('settings.hardware.tunables.empty') }}</template>
      <ListTable
        :caption="$t('settings.hardware.tunables.caption')"
        :rows="store.list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(settingsPaths.hardwareTunables, row.id)"
        :row-class="(row) => ({ 'text-medium-emphasis': row.isSystemDefault })"
        :loading="store.list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('settings.hardware.tunables.columns.tunable') }}</th>
          <th scope="col">{{ $t('settings.hardware.tunables.columns.value') }}</th>
          <th scope="col">{{ $t('settings.hardware.tunables.columns.description') }}</th>
        </template>
        <template #row="{ row, to }">
          <!-- A sysctl name has no spaces; keep the gear on its line. -->
          <th
            scope="row"
            class="text-no-wrap"
          >
            <!-- Upstream accepts a tunable without a name; its link needs a text. -->
            <RowLink
              :to="to"
              :faded="row.isSystemDefault"
              >{{ row.tunable || '–' }}</RowLink
            >
            {{ ' ' }}
            <span
              v-if="row.isSystemDefault"
              class="ms-2"
              :title="$t('settings.hardware.tunables.system_default_label')"
            >
              <v-icon
                :icon="mdiCog"
                aria-hidden="true"
              />
              <span class="d-sr-only">
                {{ $t('settings.hardware.tunables.system_default_label') }}
              </span>
            </span>
          </th>
          <td>{{ row.value || '–' }}</td>
          <td>{{ row.description || '–' }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="`${settingsPaths.hardwareTunables}/create`">
          {{ $t('settings.hardware.tunables.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </SettingsPage>
</template>
