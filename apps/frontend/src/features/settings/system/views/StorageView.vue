<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useHardwareSettingsStore } from '../stores/hardware'

// Hardware / Storage. The core API lacks these settings (legacy system_advanced_misc.php):
// the os-10sense plugin serves them.

const store = useHardwareSettingsStore()
onMounted(() => void store.storage.load())
const text = useFieldText('settings.hardware.storage')
</script>

<template>
  <TabPage
    :error="store.storage.loadError"
    :retry="store.storage.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="store.storage"
        id-prefix="hardware"
        :field-label="text.label"
      >
        <template #default="{ form }">
          <SettingsCard :title="$t('settings.hardware.storage.sections.disk_memory')">
            <CheckField
              id="hardware-use_mfs_var"
              v-model="form.use_mfs_var"
              :label="text.label('use_mfs_var')"
              :help="text.help('use_mfs_var')"
              name="use_mfs_var"
            />
            <TextField
              id="hardware-max_mfs_var"
              v-model="form.max_mfs_var"
              :label="text.label('max_mfs_var')"
              :help="text.help('max_mfs_var')"
              name="max_mfs_var"
            />
            <CheckField
              id="hardware-use_mfs_tmp"
              v-model="form.use_mfs_tmp"
              :label="text.label('use_mfs_tmp')"
              :help="text.help('use_mfs_tmp')"
              name="use_mfs_tmp"
            />
            <TextField
              id="hardware-max_mfs_tmp"
              v-model="form.max_mfs_tmp"
              :label="text.label('max_mfs_tmp')"
              :help="text.help('max_mfs_tmp')"
              name="max_mfs_tmp"
            />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
