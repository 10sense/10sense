<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SystemSettingsTab from '../../components/SystemSettingsTab.vue'
import { useHardwareSettingsStore } from '../../stores/system/hardware'

// Hardware / Storage. The core API lacks these settings (legacy system_advanced_misc.php):
// the os-10sense plugin serves them.

const store = useHardwareSettingsStore()
const text = useFieldText('settings.hardware.storage')
</script>

<template>
  <SystemSettingsTab
    page="hardware"
    :tab="store.storage"
    id-prefix="hardware"
    :field-label="text.label"
  >
    <template #default="{ form, errors }">
      <SettingsCard :title="$t('settings.hardware.storage.sections.disk_memory')">
        <CheckField
          id="hardware-use_mfs_var"
          v-model="form.use_mfs_var"
          :label="text.label('use_mfs_var')"
          :help="text.help('use_mfs_var')"
          :error="errors.use_mfs_var"
        />
        <TextField
          id="hardware-max_mfs_var"
          v-model="form.max_mfs_var"
          :label="text.label('max_mfs_var')"
          :help="text.help('max_mfs_var')"
          :error="errors.max_mfs_var"
        />
        <CheckField
          id="hardware-use_mfs_tmp"
          v-model="form.use_mfs_tmp"
          :label="text.label('use_mfs_tmp')"
          :help="text.help('use_mfs_tmp')"
          :error="errors.use_mfs_tmp"
        />
        <TextField
          id="hardware-max_mfs_tmp"
          v-model="form.max_mfs_tmp"
          :label="text.label('max_mfs_tmp')"
          :help="text.help('max_mfs_tmp')"
          :error="errors.max_mfs_tmp"
        />
      </SettingsCard>
    </template>
  </SystemSettingsTab>
</template>
