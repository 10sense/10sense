<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useManagementSettingsStore } from '../stores/management'

// Management access / SSH. The core API lacks these settings (legacy system_advanced_admin.php):
// the os-10sense plugin serves them.

const store = useManagementSettingsStore()
onMounted(() => void store.ssh.load())
const text = useFieldText('settings.management.ssh')
</script>

<template>
  <TabPage
    :error="store.ssh.loadError"
    :retry="store.ssh.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="store.ssh"
        id-prefix="management"
        :field-label="text.label"
      >
        <template #default="{ form, options }">
          <SettingsCard :title="$t('settings.management.ssh.sections.secure_shell')">
            <CheckField
              id="management-enablesshd"
              v-model="form.enablesshd"
              :label="text.label('enablesshd')"
              name="enablesshd"
            />
            <TextField
              id="management-sshport"
              v-model="form.sshport"
              :label="text.label('sshport')"
              :help="text.help('sshport')"
              name="sshport"
            />
            <InterfacesField
              id="management-sshinterfaces"
              v-model="form.sshinterfaces"
              :options="options.sshinterfaces"
              :label="text.label('sshinterfaces')"
              :help="text.help('sshinterfaces')"
              name="sshinterfaces"
            />
            <CheckField
              id="management-sshdpermitrootlogin"
              v-model="form.sshdpermitrootlogin"
              :label="text.label('sshdpermitrootlogin')"
              :help="text.help('sshdpermitrootlogin')"
              name="sshdpermitrootlogin"
            />
            <CheckField
              id="management-sshpasswordauth"
              v-model="form.sshpasswordauth"
              :label="text.label('sshpasswordauth')"
              :help="text.help('sshpasswordauth')"
              name="sshpasswordauth"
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
              name="ssh_kex"
            />
            <MultiSelectField
              id="management-ssh_ciphers"
              collapsed
              v-model="form.ssh_ciphers"
              :options="options.ssh_ciphers"
              :label="text.label('ssh_ciphers')"
              :help="text.help('ssh_ciphers')"
              name="ssh_ciphers"
            />
            <MultiSelectField
              id="management-ssh_macs"
              collapsed
              v-model="form.ssh_macs"
              :options="options.ssh_macs"
              :label="text.label('ssh_macs')"
              :help="text.help('ssh_macs')"
              name="ssh_macs"
            />
            <MultiSelectField
              id="management-ssh_keys"
              collapsed
              v-model="form.ssh_keys"
              :options="options.ssh_keys"
              :label="text.label('ssh_keys')"
              :help="text.help('ssh_keys')"
              name="ssh_keys"
            />
            <MultiSelectField
              id="management-ssh_keysig"
              collapsed
              v-model="form.ssh_keysig"
              :options="options.ssh_keysig"
              :label="text.label('ssh_keysig')"
              :help="text.help('ssh_keysig')"
              name="ssh_keysig"
            />
            <SelectField
              id="management-ssh_rekeylimit"
              v-model="form.ssh_rekeylimit"
              :options="options.ssh_rekeylimit"
              :label="text.label('ssh_rekeylimit')"
              :help="text.help('ssh_rekeylimit')"
              name="ssh_rekeylimit"
            />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
