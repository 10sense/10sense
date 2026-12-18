<script setup lang="ts">
import { onMounted } from 'vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useAuthServersStore } from '../../stores/authentication/servers'

// Authentication / Servers (legacy system_authservers.php). The local database is listed, but not
// edited here: its password policy is the Policy tab.
const { list } = useAuthServersStore()
onMounted(() => void list.load())
</script>

<template>
  <SettingsPage
    page="authentication"
    :error="list.error"
    :retry="list.load"
  >
    <ListTable
      :caption="$t('settings.authentication.servers.caption')"
      :rows="list.rows"
      :row-key="(server) => server.id || server.name"
      :to="
        (server) =>
          server.editable ? editPath(settingsPaths.authenticationServers, server.id) : undefined
      "
      :loading="list.loading"
      :empty-text="list.error ? undefined : $t('settings.authentication.servers.empty')"
    >
      <template #header>
        <th scope="col">{{ $t('settings.authentication.servers.columns.name') }}</th>
        <th scope="col">{{ $t('settings.authentication.servers.columns.type') }}</th>
        <th scope="col">{{ $t('settings.authentication.servers.columns.host') }}</th>
      </template>
      <template #row="{ row, to }">
        <td role="rowheader">
          <RowLink
            v-if="to"
            :to="to"
            >{{ row.name }}</RowLink
          >
          <template v-else>{{ row.name }}</template>
        </td>
        <td>{{ row.description }}</td>
        <td>{{ row.host || '–' }}</td>
      </template>
    </ListTable>
  </SettingsPage>
</template>
