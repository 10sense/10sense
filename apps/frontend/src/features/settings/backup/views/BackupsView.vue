<script setup lang="ts">
import { onMounted } from 'vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import DownloadCard from '../components/DownloadCard.vue'
import FactoryDefaultsCard from '../components/FactoryDefaultsCard.vue'
import RestoreCard from '../components/RestoreCard.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useFactoryDefaultsStore } from '../stores/defaults'
import { useBackupRetentionStore } from '../stores/backupRetention'

// Backup & recovery / Backups. The core API resets to factory defaults; downloading,
// restoring and the number of backups to keep come from the os-10sense plugin.

const defaults = useFactoryDefaultsStore()

const { retention } = useBackupRetentionStore()
const retentionText = useFieldText('settings.backup.backups.retention')

onMounted(() => {
  void defaults.load()
  void retention.load()
})
</script>

<template>
  <TabPage
    :error="retention.loadError"
    :retry="retention.load"
  >
    <v-form-column class="default-form-width">
      <DownloadCard />

      <RestoreCard />

    <v-form-column>
      <SettingsForm
        :form="retention"
        id-prefix="backup"
        :field-label="retentionText.label"
      >
        <template #default="{ form }">
          <SettingsCard :title="$t('settings.backup.backups.sections.retention')">
            <TextField
              id="backup-count"
              v-model="form.count"
              :label="retentionText.label('count')"
              :help="retentionText.help('count')"
              name="count"
            />
          </SettingsCard>
        </template>
      </SettingsForm>

      <FactoryDefaultsCard />
    </v-form-column>
  </TabPage>
</template>
