<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useManagementSettingsStore } from '../stores/management'

// Management access / SSH. The core API lacks these settings (legacy system_advanced_admin.php):
// the os-10sense plugin serves them.

const store = useManagementSettingsStore()
onMounted(() => void store.ssh.load())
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
        text-base="settings.management.ssh"
      >
        <template #default="{ bind }">
          <SettingsCard :title="$t('settings.management.ssh.sections.secure_shell')">
            <CheckField v-bind="bind.check('enablesshd')" />
            <TextField v-bind="bind.text('sshport')" />
            <InterfacesField v-bind="bind.interfaces('sshinterfaces')" />
            <CheckField v-bind="bind.check('sshdpermitrootlogin')" />
            <CheckField v-bind="bind.check('sshpasswordauth')" />
          </SettingsCard>
          <SettingsCard :title="$t('settings.management.ssh.sections.algorithms')">
            <MultiSelectField
              collapsed
              v-bind="bind.multi('ssh_kex')"
            />
            <MultiSelectField
              collapsed
              v-bind="bind.multi('ssh_ciphers')"
            />
            <MultiSelectField
              collapsed
              v-bind="bind.multi('ssh_macs')"
            />
            <MultiSelectField
              collapsed
              v-bind="bind.multi('ssh_keys')"
            />
            <MultiSelectField
              collapsed
              v-bind="bind.multi('ssh_keysig')"
            />
            <SelectField v-bind="bind.select('ssh_rekeylimit')" />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
