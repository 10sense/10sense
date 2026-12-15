<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import StaticAction from '../../components/common/StaticAction.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsPage from '../../components/SettingsPage.vue'

// Authentication / Tester. OPNsense has no API to test a login (legacy diag_authentication.php), so the tab
// is static.
</script>

<template>
  <SettingsPage
    page="authentication"
    no-api
  >
    <SettingsCard :title="$t('settings.authentication.tester.sections.test_login')">
      <SelectField
        id="authentication-authmode"
        model-value=""
        :options="[]"
        :label="$t('settings.authentication.tester.fields.authmode.label')"
      />
      <TextField
        id="authentication-username"
        model-value=""
        :label="$t('settings.authentication.tester.fields.username.label')"
      />
      <TextField
        id="authentication-password"
        model-value=""
        type="password"
        :label="$t('settings.authentication.tester.fields.password.label')"
      />
      <template #actions>
        <StaticAction>{{ $t('settings.authentication.tester.test') }}</StaticAction>
      </template>
    </SettingsCard>
  </SettingsPage>
</template>
