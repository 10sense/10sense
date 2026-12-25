<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useFirmwareSettingsStore } from '../stores/firmwareSettings'

const store = useFirmwareSettingsStore()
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
        id-prefix="firmware"
        text-base="settings.updates.settings"
      >
        <template #default="{ bind, options }">
          <SettingsCard
            :title="$t('settings.updates.settings.sections.firmware')"
            :description="$t('settings.updates.settings.usage')"
          >
            <SelectField
              v-bind="bind.select('mirror')"
              :options="options.mirrors"
            />
            <SelectField
              v-bind="bind.select('flavour')"
              :options="options.flavours"
            />
            <SelectField
              v-bind="bind.select('type')"
              :options="options.types"
            />
            <TextField
              v-bind="bind.text('subscription')"
              type="password"
            />
            <CheckField v-bind="bind.check('reboot')" />
            <CheckField v-bind="bind.check('aux')" />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
