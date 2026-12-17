<script setup lang="ts">
/** The buttons of the authentication servers tab: add one. */
import { settingsPaths } from '../../paths'
import { mdiPlus } from '@mdi/js'
</script>

<template>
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
