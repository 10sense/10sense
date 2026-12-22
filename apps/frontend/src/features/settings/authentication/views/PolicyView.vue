<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useAuthPolicyStore } from '../stores/authentication'

// Authentication / Policy. The core API lacks these settings (legacy system_advanced_admin.php):
// the os-10sense plugin serves them.

const store = useAuthPolicyStore()
onMounted(() => void store.policy.load())
const text = useFieldText('settings.authentication.policy')
</script>

<template>
  <TabPage
    :error="store.policy.loadError"
    :retry="store.policy.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="store.policy"
        id-prefix="authentication"
        :field-label="text.label"
      >
        <template #default="{ form, options }">
          <SettingsCard :title="$t('settings.authentication.policy.sections.authentication')">
            <MultiSelectField
              id="authentication-authmode"
              v-model="form.authmode"
              :options="options.authmode"
              :label="text.label('authmode')"
              :help="text.help('authmode')"
              name="authmode"
            />
            <SelectField
              id="authentication-sudo_allow_wheel"
              v-model="form.sudo_allow_wheel"
              :options="options.sudo_allow_wheel"
              :label="text.label('sudo_allow_wheel')"
              :help="text.help('sudo_allow_wheel')"
              name="sudo_allow_wheel"
            />
            <MultiSelectField
              id="authentication-user_allow_gen_token"
              v-model="form.user_allow_gen_token"
              :options="options.user_allow_gen_token"
              :label="text.label('user_allow_gen_token')"
              :help="text.help('user_allow_gen_token')"
              name="user_allow_gen_token"
            />
            <CheckField
              id="authentication-noroot"
              v-model="form.noroot"
              :label="text.label('noroot')"
              :help="text.help('noroot')"
              name="noroot"
            />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
