<script setup lang="ts">
import { computed, onMounted } from 'vue'
import ActionError from '@/features/app/components/ActionError.vue'
import ToolForm from '@/features/app/components/ToolForm.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import TesterFailure from '../../components/authentication/TesterFailure.vue'
import TesterResult from '../../components/authentication/TesterResult.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { useAuthTesterStore } from '../../stores/authentication/tester'

// Authentication / Tester (legacy diag_authentication.php): signs a user in on a server, without
// opening a session, and says who they are for the firewall.
const store = useAuthTesterStore()
// The store outlives the page: what was tested before is not shown again.
onMounted(() => {
  store.reset()
  void store.load()
})

const servers = computed(() => store.servers.map((value) => ({ value, label: value })))
const result = computed(() => store.result)
</script>

<template>
  <SettingsPage
    page="authentication"
    :error="store.loadError"
    :retry="store.load"
  >
    <ActionError :action="store.test" />
    <ToolForm
      :submit-label="$t('settings.authentication.tester.test')"
      :busy-label="$t('settings.authentication.tester.testing')"
      :busy="store.test.busy"
      :invalid="store.servers.length === 0"
      :errors="store.validations"
      @submit="store.test.run()"
    >
      <SelectField
        id="authentication-authmode"
        v-model="store.server"
        :options="servers"
        :label="$t('settings.authentication.tester.fields.authmode.label')"
        :error="store.validations.server"
      />
      <TextField
        id="authentication-username"
        v-model="store.username"
        autocomplete="off"
        :label="$t('settings.authentication.tester.fields.username.label')"
        :error="store.validations.username"
      />
      <TextField
        id="authentication-password"
        v-model="store.password"
        type="password"
        :label="$t('settings.authentication.tester.fields.password.label')"
        :error="store.validations.password"
      />
    </ToolForm>

    <!-- The answer to the button, so it is announced. -->
    <div role="status">
      <section v-if="result?.authenticated === true">
        <TesterResult
          :name="store.testedAs"
          :result="result"
        />
      </section>
      <TesterFailure
        v-else-if="result?.authenticated === false"
        :name="store.testedAs"
        :errors="result.errors"
      />
    </div>
  </SettingsPage>
</template>
