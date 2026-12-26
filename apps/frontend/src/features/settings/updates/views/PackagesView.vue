<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import FilterBar from '@/features/app/components/filter/FilterBar.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import FirmwareJobPanel from '../components/FirmwareJobPanel.vue'
import Notice from '@/features/app/components/Notice.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useFirmwareInfoStore, type FirmwarePackage } from '../stores/firmwareInfo'
import { usePackageFilterStore } from '../stores/packageFilter'
import { mdiLock } from '@mdi/js'

const { t } = useTranslation()
const info = useFirmwareInfoStore()
const filter = usePackageFilterStore()

const detailPath = ({ name }: FirmwarePackage) => editPath(settingsPaths.updatesPackages, name)

/** The firewall answered, and has no installed package: something is wrong with it. */
const hasNone = computed(() => !info.error && info.isLoaded && info.installedPackages.length === 0)
const emptyText = computed(() =>
  info.isLoaded && !hasNone.value && filter.isActive
    ? t('settings.updates.packages.empty_filtered')
    : undefined
)

onMounted(() => void info.load())
</script>

<template>
  <TabPage>
    <!-- Always there: it follows the job that runs, and the actions of the drawer wait for it. -->
    <FirmwareJobPanel />
    <Notice
      v-if="hasNone"
      variant="danger"
    >
      {{ $t('settings.updates.packages.empty') }}
    </Notice>
    <FilterBar>
      <SearchField v-model="filter.text" />
    </FilterBar>
    <LoadErrorNotice :error="info.error">
      <ListTable
        :caption="$t('settings.updates.packages.caption')"
        :rows="filter.filtered"
        :row-key="({ name }) => name"
        :to="detailPath"
        :loading="info.loading"
        :empty-text="emptyText"
      >
        <template #header>
          <!-- The columns speak for themselves: their names are for screen readers. -->
          <th
            scope="col"
            class="d-sr-only"
          >
            {{ $t('settings.updates.packages.columns.name') }}
          </th>
          <th
            scope="col"
            class="d-sr-only"
          >
            {{ $t('settings.updates.packages.columns.description') }}
          </th>
          <th
            scope="col"
            class="d-sr-only"
          >
            {{ $t('settings.updates.packages.columns.version') }}
          </th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink :to="to">{{ row.name }}</RowLink>
            <span
              v-if="row.locked"
              class="ms-2"
              role="img"
              :aria-label="$t('settings.updates.packages.lock_state.locked')"
            >
              <v-icon
                :icon="mdiLock"
                aria-hidden="true"
              />
            </span>
          </th>
          <td class="text-medium-emphasis">{{ row.comment }}</td>
          <td>{{ row.version }}</td>
        </template>
      </ListTable>
    </LoadErrorNotice>
  </TabPage>
</template>
