<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useGeneralSettingsStore } from '../stores/general'

// General / Network & DNS. The core API lacks these settings (legacy system_general.php):
// the os-10sense plugin serves them.

const store = useGeneralSettingsStore()
onMounted(() => void store.network.load())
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
        text-base="settings.general.network"
      >
        <template #default="{ bind }">
          <SectionCard :title="$t('settings.general.network.sections.networking')">
            <CheckField v-bind="bind.check('prefer_ipv4')" />
          </SectionCard>
          <SectionCard :title="$t('settings.general.network.sections.dns')">
            <TextField v-bind="bind.text('dnsservers')" />
            <TextField v-bind="bind.text('dnssearchdomain')" />
            <CheckField v-bind="bind.check('dnsallowoverride')" />
            <CheckField v-bind="bind.check('dnslocalhost')" />
          </SectionCard>
          <SectionCard :title="$t('settings.general.network.sections.gateways')">
            <CheckField v-bind="bind.check('gw_switch_default')" />
          </SectionCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
