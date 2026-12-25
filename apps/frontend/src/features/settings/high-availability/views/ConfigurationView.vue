<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useHasyncStore } from '../stores/hasync'

const store = useHasyncStore()
onMounted(() => void store.settings.load())
</script>

<template>
  <TabPage
    :error="store.settings.loadError"
    :retry="store.settings.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="store.settings"
        id-prefix="hasync"
        text-base="settings.high_availability.configuration"
      >
        <template #default="{ bind, options }">
          <SettingsCard :title="$t('settings.high_availability.configuration.sections.state_sync')">
            <SelectField
              v-bind="bind.select('pfsyncinterface')"
              :options="options.interfaces"
            />
            <TextField v-bind="bind.text('pfsyncpeerip')" />
            <CheckField v-bind="bind.check('disablepreempt')" />
            <CheckField v-bind="bind.check('disconnectppps')" />
            <CheckField v-bind="bind.check('pfsyncdefer')" />
          </SettingsCard>
          <SettingsCard
            :title="$t('settings.high_availability.configuration.sections.config_sync')"
          >
            <TextField v-bind="bind.text('synchronizetoip')" />
            <TextField v-bind="bind.text('username')" />
            <TextField
              v-bind="bind.text('password')"
              type="password"
            />
            <CheckField v-bind="bind.check('verifypeer')" />
            <MultiSelectField
              v-bind="bind.multi('syncitems')"
              :options="options.services"
            />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
