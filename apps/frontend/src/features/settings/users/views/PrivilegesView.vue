<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import SearchField from '@/features/app/components/form/SearchField.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { settingsPaths } from '../../paths'
import { usePrivilegeFilterStore } from '../stores/privilegeFilter'
import { usePrivilegesStore, type Privilege } from '../stores/privileges'

const { t } = useTranslation()
const { list } = usePrivilegesStore()
const filter = usePrivilegeFilterStore()

const detailPath = ({ id }: Privilege) => `${settingsPaths.usersPrivileges}/edit/${id}`

/** The filter hides the rows there are: not the empty list of a load that failed. */
const noMatches = computed(() =>
  filter.isActive && list.rows.length > 0 && filter.filtered.length === 0
    ? t('settings.users.privileges.empty_filtered')
    : undefined
)

onMounted(() => void list.load())
</script>

<template>
  <SettingsPage
    page="users"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('settings.users.privileges.empty') }}</template>
      <template #toolbar>
        <TableToolbar>
          <SearchField
            v-model="filter.text"
            :label="$t('settings.users.privileges.filter.label')"
          />
        </TableToolbar>
      </template>
      <ListTable
        :caption="$t('settings.users.privileges.caption')"
        :rows="filter.filtered"
        :row-key="({ id }) => id"
        :to="detailPath"
        :loading="list.loading"
        :empty-text="noMatches"
      >
        <template #header>
          <BTh scope="col">{{ $t('settings.users.privileges.columns.privilege') }}</BTh>
          <BTh scope="col">{{ $t('settings.users.privileges.columns.users') }}</BTh>
          <BTh scope="col">{{ $t('settings.users.privileges.columns.groups') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </BTh>
          <BTd>{{ row.users.length }}</BTd>
          <BTd>{{ row.groups.length }}</BTd>
        </template>
      </ListTable>
    </TableContainer>
  </SettingsPage>
</template>
