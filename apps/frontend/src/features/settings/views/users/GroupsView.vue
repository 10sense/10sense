<script setup lang="ts">
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'
import { onMounted } from 'vue'
import { BTd, BTh, BButton } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useGroupsStore } from '../../stores/users/groups'

const { list } = useGroupsStore()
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
        :to="`${settingsPaths.usersGroups}/create`"
        variant="outline-primary"
        size="sm"
      >
        <FontAwesomeIcon
          :icon="faPlus"
          class="me-2"
          aria-hidden="true"
        />
        {{ $t('settings.users.groups.add') }}
      </BButton>
    </template>
    <ListTable
      :caption="$t('settings.users.groups.caption')"
      :rows="list.rows"
      :row-key="(group) => group.id"
      :to="(group) => editPath(settingsPaths.usersGroups, group.id)"
      :loading="list.loading"
      :empty-text="list.error ? undefined : $t('settings.users.groups.empty')"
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
  </SettingsPage>
</template>
