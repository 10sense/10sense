<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import { faGear } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useTunablesStore } from '../stores/tunables'

const store = useTunablesStore()
onMounted(() => void store.list.load())
</script>

<template>
  <SettingsPage
    page="hardware"
    :error="store.list.error"
    :retry="store.list.load"
    :apply="store.apply"
  >
    <TableContainer :empty="store.list.empty">
      <template #empty>{{ $t('settings.hardware.tunables.empty') }}</template>
      <ListTable
        :caption="$t('settings.hardware.tunables.caption')"
        :rows="store.list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(settingsPaths.hardwareTunables, row.id)"
        :row-class="(row) => ({ 'is-faded': row.isSystemDefault })"
        :loading="store.list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('settings.hardware.tunables.columns.tunable') }}</BTh>
          <BTh scope="col">{{ $t('settings.hardware.tunables.columns.value') }}</BTh>
          <BTh scope="col">{{ $t('settings.hardware.tunables.columns.description') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <!-- Upstream accepts a tunable without a name; its link needs a text. -->
            <RowLink :to="to">{{ row.tunable || '–' }}</RowLink>
            {{ ' ' }}
            <span
              v-if="row.isSystemDefault"
              class="ms-2"
              :title="$t('settings.hardware.tunables.system_default_label')"
            >
              <FontAwesomeIcon
                :icon="faGear"
                aria-hidden="true"
              />
              <span class="visually-hidden">
                {{ $t('settings.hardware.tunables.system_default_label') }}
              </span>
            </span>
          </BTh>
          <BTd>{{ row.value || '–' }}</BTd>
          <BTd>{{ row.description || '–' }}</BTd>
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
