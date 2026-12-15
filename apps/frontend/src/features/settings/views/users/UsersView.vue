<script setup lang="ts">
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'
import { onMounted } from 'vue'
import { BTd, BTh, BButton } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { settingsPaths } from '../../paths'
import { useUsersStore } from '../../stores/users/users'

const { list } = useUsersStore()
onMounted(() => void list.load())
</script>

<template>
  <SettingsPage
    page="users"
    :error="list.error"
    :retry="list.load"
  >
    <template #actions>
      <BButton
        :to="`${settingsPaths.usersUsers}/create`"
        variant="outline-primary"
        size="sm"
      >
        <FontAwesomeIcon
          :icon="faPlus"
          class="me-2"
          aria-hidden="true"
        />
        {{ $t('settings.users.users.add') }}
      </BButton>
    </template>
    <ListTable
      :caption="$t('settings.users.users.caption')"
      :rows="list.rows"
      :row-key="(user) => user.id"
      :to="(user) => `${settingsPaths.usersUsers}/edit/${user.id}`"
      :loading="list.loading"
      :empty-text="list.error ? undefined : $t('settings.users.users.empty')"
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
  </SettingsPage>
</template>
