<script setup lang="ts">
/** The buttons of the authentication servers tab: add one. */
import { settingsPaths } from '../../paths'
import { mdiPlus } from '@mdi/js'
</script>

<template>
  <v-btn
    :to="`${settingsPaths.authenticationServers}/create`"
    color="primary"
    variant="flat"
  >
    <v-icon
      :icon="mdiPlus"
      class="me-2"
      aria-hidden="true"
    />
    {{ $t('settings.authentication.servers.add') }}
  </v-btn>
</template>
