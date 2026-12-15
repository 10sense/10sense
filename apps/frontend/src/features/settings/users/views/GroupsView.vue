<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useGroupsStore } from '../stores/groups'

const { list } = useGroupsStore()
onMounted(() => void list.load())
</script>

<template>
  <SettingsPage
    page="users"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('settings.users.groups.empty') }}</template>
      <ListTable
        :caption="$t('settings.users.groups.caption')"
        :rows="list.rows"
        :row-key="(group) => group.id"
        :to="(group) => editPath(settingsPaths.usersGroups, group.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('settings.users.groups.columns.name') }}</BTh>
          <BTh scope="col">{{ $t('settings.users.groups.columns.members') }}</BTh>
          <BTh scope="col">{{ $t('settings.users.groups.columns.description') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </BTh>
          <BTd>{{ row.members }}</BTd>
          <BTd>{{ row.description || '–' }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="`${settingsPaths.usersGroups}/create`">
          {{ $t('settings.users.groups.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </SettingsPage>
</template>
