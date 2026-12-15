<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { settingsPaths } from '../../paths'
import { usePrivilegeFilterStore } from '../../stores/users/privilegeFilter'
import { usePrivilegesStore, type Privilege } from '../../stores/users/privileges'

const { t } = useTranslation()
const { list } = usePrivilegesStore()
const filter = usePrivilegeFilterStore()

const detailPath = ({ id }: Privilege) => `${settingsPaths.usersPrivileges}/edit/${id}`

const emptyText = computed(() => {
  // The filter hides the rows there are; without rows, a failed load is why.
  if (list.rows.length === 0 && list.error) return undefined
  return filter.isActive
    ? t('settings.users.privileges.empty_filtered')
    : t('settings.users.privileges.empty')
})

onMounted(() => void list.load())
</script>

<template>
  <SettingsPage
    page="users"
    :error="list.error"
    :retry="list.load"
  >
    <ListTable
      :caption="$t('settings.users.privileges.caption')"
      :rows="filter.filtered"
      :row-key="({ id }) => id"
      :to="detailPath"
      :loading="list.loading"
      :empty-text="emptyText"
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
  </SettingsPage>
</template>
