<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useUsersStore } from '../stores/users'

const { list } = useUsersStore()
onMounted(() => void list.load())
</script>

<template>
  <SettingsPage
    page="users"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('settings.users.users.empty') }}</template>
      <ListTable
        :caption="$t('settings.users.users.caption')"
        :rows="list.rows"
        :row-key="(user) => user.id"
        :to="(user) => editPath(settingsPaths.usersUsers, user.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('settings.users.users.columns.username') }}</BTh>
          <BTh scope="col">{{ $t('settings.users.users.columns.full_name') }}</BTh>
          <BTh scope="col">{{ $t('settings.users.users.columns.groups') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </BTh>
          <BTd>{{ row.fullName || '–' }}</BTd>
          <BTd>{{ row.groups || '–' }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="`${settingsPaths.usersUsers}/create`">
          {{ $t('settings.users.users.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </SettingsPage>
</template>
