<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SystemSettingsTab from '../../components/SystemSettingsTab.vue'
import { useManagementSettingsStore } from '../../stores/system/management'

// Management access / SSH. The core API lacks these settings (legacy system_advanced_admin.php):
// the os-10sense plugin serves them.

const store = useManagementSettingsStore()
const text = useFieldText('settings.management.ssh')
</script>

<template>
  <SystemSettingsTab
    page="management"
    :tab="store.ssh"
    id-prefix="management"
    :field-label="text.label"
  >
    <template #default="{ form, options, errors }">
      <SettingsCard :title="$t('settings.management.ssh.sections.secure_shell')">
        <CheckField
          id="management-enablesshd"
          v-model="form.enablesshd"
          :label="text.label('enablesshd')"
          :error="errors.enablesshd"
        />
        <TextField
          id="management-sshport"
          v-model="form.sshport"
          :label="text.label('sshport')"
          :help="text.help('sshport')"
          :error="errors.sshport"
        />
        <InterfacesField
          id="management-sshinterfaces"
          v-model="form.sshinterfaces"
          :options="options.sshinterfaces"
          :label="text.label('sshinterfaces')"
          :help="text.help('sshinterfaces')"
          :error="errors.sshinterfaces"
        />
        <CheckField
          id="management-sshdpermitrootlogin"
          v-model="form.sshdpermitrootlogin"
          :label="text.label('sshdpermitrootlogin')"
          :help="text.help('sshdpermitrootlogin')"
          :error="errors.sshdpermitrootlogin"
        />
        <CheckField
          id="management-sshpasswordauth"
          v-model="form.sshpasswordauth"
          :label="text.label('sshpasswordauth')"
          :help="text.help('sshpasswordauth')"
          :error="errors.sshpasswordauth"
        />
      </SettingsCard>
      <SettingsCard :title="$t('settings.management.ssh.sections.algorithms')">
        <MultiSelectField
          id="management-ssh_kex"
          collapsed
          v-model="form.ssh_kex"
          :options="options.ssh_kex"
          :label="text.label('ssh_kex')"
          :help="text.help('ssh_kex')"
          :error="errors.ssh_kex"
        />
        <MultiSelectField
          id="management-ssh_ciphers"
          collapsed
          v-model="form.ssh_ciphers"
          :options="options.ssh_ciphers"
          :label="text.label('ssh_ciphers')"
          :help="text.help('ssh_ciphers')"
          :error="errors.ssh_ciphers"
        />
        <MultiSelectField
          id="management-ssh_macs"
          collapsed
          v-model="form.ssh_macs"
          :options="options.ssh_macs"
          :label="text.label('ssh_macs')"
          :help="text.help('ssh_macs')"
          :error="errors.ssh_macs"
        />
        <MultiSelectField
          id="management-ssh_keys"
          collapsed
          v-model="form.ssh_keys"
          :options="options.ssh_keys"
          :label="text.label('ssh_keys')"
          :help="text.help('ssh_keys')"
          :error="errors.ssh_keys"
        />
        <MultiSelectField
          id="management-ssh_keysig"
          collapsed
          v-model="form.ssh_keysig"
          :options="options.ssh_keysig"
          :label="text.label('ssh_keysig')"
          :help="text.help('ssh_keysig')"
          :error="errors.ssh_keysig"
        />
        <SelectField
          id="management-ssh_rekeylimit"
          v-model="form.ssh_rekeylimit"
          :options="options.ssh_rekeylimit"
          :label="text.label('ssh_rekeylimit')"
          :help="text.help('ssh_rekeylimit')"
          :error="errors.ssh_rekeylimit"
        />
      </SettingsCard>
    </template>
  </SystemSettingsTab>
</template>
