<script setup lang="ts">
import { computed } from 'vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useMessage } from '@/lib/useMessage'
import ActionError from '@/features/app/components/ActionError.vue'
import Notice from '@/features/app/components/Notice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useBackupDownloadStore } from '../../stores/backup/download'
import { useRestoreStore } from '../../stores/backup/restore'

/**
 * The "Download backup" card, with the options of the legacy diag_backup.php.
 * They need the os-10sense plugin: without it only the plain configuration can be
 * downloaded, and another choice holds the download back.
 */
const { render } = useMessage()
const store = useBackupDownloadStore()
// The restore card asks the plugin on mount, so it knows first whether it is there.
const restore = useRestoreStore()

const unsupported = computed(() => (store.missing || restore.missing) && !store.plain)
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
    <div role="status">
      <Notice
        v-if="unsupported"
        variant="warning"
      >
        {{ $t('settings.backup.backups.download.unsupported') }}
      </Notice>
    </div>
    <template #actions>
      <ConfirmingButton
        color="primary"
        variant="flat"
        :loading="store.download.busy"
        :disabled="unsupported"
        @confirm="store.download.run()"
      >
        {{ $t('settings.backup.backups.download.label') }}
      </ConfirmingButton>
    </template>
  </SettingsCard>
</template>
