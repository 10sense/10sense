<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useAuthPolicyStore } from '../stores/authentication'

// Authentication / Policy. The core API lacks these settings (legacy system_advanced_admin.php):
// the os-10sense plugin serves them.

const store = useAuthPolicyStore()
onMounted(() => void store.policy.load())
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
        text-base="settings.authentication.policy"
      >
        <template #default="{ bind }">
          <SettingsCard :title="$t('settings.authentication.policy.sections.authentication')">
            <MultiSelectField v-bind="bind.multi('authmode')" />
            <SelectField v-bind="bind.select('sudo_allow_wheel')" />
            <MultiSelectField v-bind="bind.multi('user_allow_gen_token')" />
            <CheckField v-bind="bind.check('noroot')" />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
