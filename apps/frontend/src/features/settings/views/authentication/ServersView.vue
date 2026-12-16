<script setup lang="ts">
import ListTable from '@/features/app/components/table/ListTable.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { settingsPaths } from '../../paths'
import { mdiPlus } from '@mdi/js'

// Authentication / Servers. OPNsense has no API for authentication servers (legacy
// system_authservers.php), so the tab is static: the list never has rows.
</script>

<template>
  <SettingsPage
    page="authentication"
    no-api
  >
    <template #actions>
      <v-btn
        :to="`${settingsPaths.authenticationServers}/create`"
        color="primary"
        variant="outlined"
        size="small"
      >
        <v-icon
          :icon="mdiPlus"
          class="me-2"
          aria-hidden="true"
        />
        {{ $t('settings.authentication.servers.add') }}
      </v-btn>
    </template>
    <ListTable
      :caption="$t('settings.authentication.servers.caption')"
      :rows="[]"
      :row-key="() => ''"
      :empty-text="$t('settings.authentication.servers.empty')"
    >
      <template #header>
        <th scope="col">{{ $t('settings.authentication.servers.columns.name') }}</th>
        <th scope="col">{{ $t('settings.authentication.servers.columns.type') }}</th>
        <th scope="col">{{ $t('settings.authentication.servers.columns.host') }}</th>
      </template>
    </ListTable>
  </SettingsPage>
</template>
