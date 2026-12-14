<script setup lang="ts">
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'
import { BTh, BButton } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { settingsPaths } from '../../paths'

// Authentication / Servers. OPNsense has no API for authentication servers (legacy
// system_authservers.php), so the tab is static: the list never has rows.
</script>

<template>
  <SettingsPage
    page="authentication"
    no-api
  >
    <template #actions>
      <BButton
        :to="`${settingsPaths.authenticationServers}/create`"
        variant="outline-primary"
        size="sm"
      >
        <FontAwesomeIcon
          :icon="faPlus"
          class="me-2"
          aria-hidden="true"
        />
        {{ $t('settings.authentication.servers.add') }}
      </BButton>
    </template>
    <ListTable
      :caption="$t('settings.authentication.servers.caption')"
      :rows="[]"
      :row-key="() => ''"
      :empty-text="$t('settings.authentication.servers.empty')"
    >
      <template #header>
        <BTh scope="col">{{ $t('settings.authentication.servers.columns.name') }}</BTh>
        <BTh scope="col">{{ $t('settings.authentication.servers.columns.type') }}</BTh>
        <BTh scope="col">{{ $t('settings.authentication.servers.columns.host') }}</BTh>
      </template>
    </ListTable>
  </SettingsPage>
</template>
