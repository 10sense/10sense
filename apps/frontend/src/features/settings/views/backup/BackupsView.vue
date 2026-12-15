<script setup lang="ts">
import { onMounted } from 'vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import DownloadCard from '../../components/backup/DownloadCard.vue'
import FactoryDefaultsCard from '../../components/backup/FactoryDefaultsCard.vue'
import RestoreCard from '../../components/backup/RestoreCard.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { useFactoryDefaultsStore } from '../../stores/backup/defaults'
import { useBackupRetentionStore } from '../../stores/system/backupRetention'

// Backup & recovery / Backups. The core API resets to factory defaults and
// downloads the plain configuration. The download options, restoring and the number
// of backups to keep come from the os-10sense plugin.

const defaults = useFactoryDefaultsStore()

const { retention } = useBackupRetentionStore()
const retentionText = useFieldText('settings.backup.backups.retention')

onMounted(() => {
  void defaults.load()
  void retention.settings.load()
})
</script>

<template>
  <SettingsPage
    page="backup"
    :list="
      retention.missing
        ? undefined
        : { error: retention.settings.loadError, load: retention.settings.load }
    "
  >
    <DownloadCard />

    <RestoreCard />

    <SettingsCard
      v-if="retention.missing"
      :title="$t('settings.backup.backups.sections.retention')"
      disabled
    >
      <TextField
        id="backup-count"
        model-value=""
        :label="retentionText.label('count')"
        :help="retentionText.help('count')"
      />
    </SettingsCard>
    <SettingsForm
      v-else
      :form="retention.settings"
      id-prefix="backup"
      :field-label="retentionText.label"
    >
      <template #default="{ form, errors }">
        <SettingsCard :title="$t('settings.backup.backups.sections.retention')">
          <TextField
            id="backup-count"
            v-model="form.count"
            :label="retentionText.label('count')"
            :help="retentionText.help('count')"
            :error="errors.count"
          />
        </SettingsCard>
      </template>
    </SettingsForm>

    <FactoryDefaultsCard />
  </SettingsPage>
</template>
