<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useHardwareSettingsStore } from '../stores/hardware'

// Hardware / Storage. The core API lacks these settings (legacy system_advanced_misc.php):
// the os-10sense plugin serves them.

const store = useHardwareSettingsStore()
onMounted(() => void store.storage.load())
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
        text-base="settings.hardware.storage"
      >
        <template #default="{ bind }">
          <SettingsCard :title="$t('settings.hardware.storage.sections.disk_memory')">
            <CheckField v-bind="bind.check('use_mfs_var')" />
            <TextField v-bind="bind.text('max_mfs_var')" />
            <CheckField v-bind="bind.check('use_mfs_tmp')" />
            <TextField v-bind="bind.text('max_mfs_tmp')" />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
