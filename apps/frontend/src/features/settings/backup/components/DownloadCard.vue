<script setup lang="ts">
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useMessage } from '@/lib/useMessage'
import ActionError from '@/features/app/components/ActionError.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useBackupDownloadStore } from '../stores/download'

/**
 * The "Download backup" card, with the options of the legacy diag_backup.php,
 * through the os-10sense plugin.
 */
const { render } = useMessage()
const store = useBackupDownloadStore()
</script>

<template>
  <SettingsCard
    :title="$t('settings.backup.backups.sections.download')"
    :description="$t('settings.backup.backups.download.description')"
  >
    <template #notice>
      <ActionError :action="store.download" />
    </template>
    <CheckField
      id="backup-rrd"
      v-model="store.skipRrd"
      :label="$t('settings.backup.backups.download.fields.rrd.label')"
    />
    <CheckField
      id="backup-encrypt"
      v-model="store.encrypt"
      :label="$t('settings.backup.backups.download.fields.encrypt.label')"
    />
    <template v-if="store.encrypt">
      <TextField
        id="backup-password"
        v-model="store.password"
        type="password"
        autocomplete="new-password"
        :label="$t('settings.backup.backups.download.fields.password.label')"
        :error="store.passwordError ? render(store.passwordError) : undefined"
      />
      <TextField
        id="backup-confirmation"
        v-model="store.confirmation"
        type="password"
        autocomplete="new-password"
        :label="$t('settings.backup.backups.download.fields.confirmation.label')"
        :error="store.confirmationError ? render(store.confirmationError) : undefined"
      />
    </template>
    <template #actions>
      <ConfirmingButton
        color="primary"
        variant="flat"
        :loading="store.download.busy"
        @confirm="store.download.run()"
      >
        {{ $t('settings.backup.backups.download.label') }}
      </ConfirmingButton>
    </template>
  </SettingsCard>
</template>
