<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useGeneralSettingsStore } from '../stores/general'

// General / Network & DNS. The core API lacks these settings (legacy system_general.php):
// the os-10sense plugin serves them.

const store = useGeneralSettingsStore()
onMounted(() => void store.network.load())
const text = useFieldText('settings.general.network')
</script>

<template>
  <TabPage
    :error="store.network.loadError"
    :retry="store.network.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="store.network"
        id-prefix="general"
        :field-label="text.label"
      >
        <template #default="{ form }">
          <SettingsCard :title="$t('settings.general.network.sections.networking')">
            <CheckField
              id="general-prefer_ipv4"
              v-model="form.prefer_ipv4"
              :label="text.label('prefer_ipv4')"
              :help="text.help('prefer_ipv4')"
              name="prefer_ipv4"
            />
          </SettingsCard>
          <SettingsCard :title="$t('settings.general.network.sections.dns')">
            <TextField
              id="general-dnsservers"
              v-model="form.dnsservers"
              :label="text.label('dnsservers')"
              :help="text.help('dnsservers')"
              name="dnsservers"
            />
            <TextField
              id="general-dnssearchdomain"
              v-model="form.dnssearchdomain"
              :label="text.label('dnssearchdomain')"
              :help="text.help('dnssearchdomain')"
              name="dnssearchdomain"
            />
            <CheckField
              id="general-dnsallowoverride"
              v-model="form.dnsallowoverride"
              :label="text.label('dnsallowoverride')"
              :help="text.help('dnsallowoverride')"
              name="dnsallowoverride"
            />
            <CheckField
              id="general-dnslocalhost"
              v-model="form.dnslocalhost"
              :label="text.label('dnslocalhost')"
              :help="text.help('dnslocalhost')"
              name="dnslocalhost"
            />
          </SettingsCard>
          <SettingsCard :title="$t('settings.general.network.sections.gateways')">
            <CheckField
              id="general-gw_switch_default"
              v-model="form.gw_switch_default"
              :label="text.label('gw_switch_default')"
              :help="text.help('gw_switch_default')"
              name="gw_switch_default"
            />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
