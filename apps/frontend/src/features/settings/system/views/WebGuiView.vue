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

// Management access / Web GUI. The core API lacks these settings (legacy system_advanced_admin.php):
// the os-10sense plugin serves them.
//
// HTTP Redirect, DNS Rebind Check and HTTP_REFERER enforcement are phrased positively, as in the
// mock. Upstream's checkboxes mean the opposite ("Disable web GUI redirect rule"), so these three
// help texts are inverted here, and the plugin inverts the values. Login messages keep upstream's
// meaning: checked, successful logins are not logged.

const store = useManagementSettingsStore()
onMounted(() => void store.web.load())
const text = useFieldText('settings.management.web')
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
        :field-label="text.label"
      >
        <template #default="{ form, options }">
          <SettingsCard :title="$t('settings.management.web.sections.web_gui')">
            <SelectField
              id="management-ssl_certref"
              v-model="form.ssl_certref"
              :options="options.ssl_certref"
              :label="text.label('ssl_certref')"
              :help="text.help('ssl_certref')"
              name="ssl_certref"
            />
            <TextField
              id="management-webguiport"
              v-model="form.webguiport"
              :label="text.label('webguiport')"
              :help="text.help('webguiport')"
              name="webguiport"
            />
            <InterfacesField
              id="management-webguiinterfaces"
              v-model="form.webguiinterfaces"
              :options="options.webguiinterfaces"
              :label="text.label('webguiinterfaces')"
              :help="text.help('webguiinterfaces')"
              name="webguiinterfaces"
            />
            <CheckField
              id="management-http_redirect"
              v-model="form.http_redirect"
              :label="text.label('http_redirect')"
              :help="text.help('http_redirect')"
              name="http_redirect"
            />
            <TextField
              id="management-session_timeout"
              v-model="form.session_timeout"
              :label="text.label('session_timeout')"
              :help="text.help('session_timeout')"
              name="session_timeout"
            />
            <CheckField
              id="management-login_messages"
              v-model="form.login_messages"
              :label="text.label('login_messages')"
              :help="text.help('login_messages')"
              name="login_messages"
            />
          </SettingsCard>
          <SettingsCard :title="$t('settings.management.web.sections.security')">
            <MultiSelectField
              id="management-ssl_ciphers"
              v-model="form.ssl_ciphers"
              :options="options.ssl_ciphers"
              :label="text.label('ssl_ciphers')"
              :help="text.help('ssl_ciphers')"
              name="ssl_ciphers"
            />
            <CheckField
              id="management-ssl_hsts"
              v-model="form.ssl_hsts"
              :label="text.label('ssl_hsts')"
              :help="text.help('ssl_hsts')"
              name="ssl_hsts"
            />
            <CheckField
              id="management-dns_rebind_check"
              v-model="form.dns_rebind_check"
              :label="text.label('dns_rebind_check')"
              :help="text.help('dns_rebind_check')"
              name="dns_rebind_check"
            />
            <TextField
              id="management-althostnames"
              v-model="form.althostnames"
              :label="text.label('althostnames')"
              :help="text.help('althostnames')"
              name="althostnames"
            />
            <CheckField
              id="management-http_referer_check"
              v-model="form.http_referer_check"
              :label="text.label('http_referer_check')"
              :help="text.help('http_referer_check')"
              name="http_referer_check"
            />
          </SettingsCard>
          <SettingsCard :title="$t('settings.management.web.sections.server')">
            <SelectField
              id="management-compression"
              v-model="form.compression"
              :options="options.compression"
              :label="text.label('compression')"
              :help="text.help('compression')"
              name="compression"
            />
            <CheckField
              id="management-httpaccesslog"
              v-model="form.httpaccesslog"
              :label="text.label('httpaccesslog')"
              :help="text.help('httpaccesslog')"
              name="httpaccesslog"
            />
            <CheckField
              id="management-loglighttpd"
              v-model="form.loglighttpd"
              :label="text.label('loglighttpd')"
              :help="text.help('loglighttpd')"
              name="loglighttpd"
            />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
