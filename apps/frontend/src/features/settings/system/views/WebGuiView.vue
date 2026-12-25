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

// Management access / Web GUI. The core API lacks these settings (legacy system_advanced_admin.php):
// the os-10sense plugin serves them.
//
// HTTP Redirect, DNS Rebind Check and HTTP_REFERER enforcement are phrased positively, as in the
// mock. Upstream's checkboxes mean the opposite ("Disable web GUI redirect rule"), so these three
// help texts are inverted here, and the plugin inverts the values. Login messages keep upstream's
// meaning: checked, successful logins are not logged.

const store = useManagementSettingsStore()
onMounted(() => void store.web.load())
</script>

<template>
  <TabPage
    :error="store.web.loadError"
    :retry="store.web.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="store.web"
        id-prefix="management"
        text-base="settings.management.web"
      >
        <template #default="{ bind }">
          <SettingsCard :title="$t('settings.management.web.sections.web_gui')">
            <SelectField v-bind="bind.select('ssl_certref')" />
            <TextField v-bind="bind.text('webguiport')" />
            <InterfacesField v-bind="bind.interfaces('webguiinterfaces')" />
            <CheckField v-bind="bind.check('http_redirect')" />
            <TextField v-bind="bind.text('session_timeout')" />
            <CheckField v-bind="bind.check('login_messages')" />
          </SettingsCard>
          <SettingsCard :title="$t('settings.management.web.sections.security')">
            <MultiSelectField v-bind="bind.multi('ssl_ciphers')" />
            <CheckField v-bind="bind.check('ssl_hsts')" />
            <CheckField v-bind="bind.check('dns_rebind_check')" />
            <TextField v-bind="bind.text('althostnames')" />
            <CheckField v-bind="bind.check('http_referer_check')" />
          </SettingsCard>
          <SettingsCard :title="$t('settings.management.web.sections.server')">
            <SelectField v-bind="bind.select('compression')" />
            <CheckField v-bind="bind.check('httpaccesslog')" />
            <CheckField v-bind="bind.check('loglighttpd')" />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
