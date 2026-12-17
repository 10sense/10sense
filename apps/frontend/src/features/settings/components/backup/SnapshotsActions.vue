<script setup lang="ts">
/** The buttons of the snapshots tab: add one, where the firewall has snapshots. */
import { settingsPaths } from '../../paths'
import { useSnapshotsStore } from '../../stores/backup/snapshots'
import { mdiPlus } from '@mdi/js'

const store = useSnapshotsStore()
</script>

<template>
  <v-btn
    v-if="store.supported"
    :to="`${settingsPaths.backupSnapshots}/create`"
    color="primary"
    variant="outlined"
    size="small"
  >
    <v-icon
      :icon="mdiPlus"
      class="me-2"
      aria-hidden="true"
    />
    {{ $t('settings.backup.snapshots.add') }}
  </v-btn>
</template>
