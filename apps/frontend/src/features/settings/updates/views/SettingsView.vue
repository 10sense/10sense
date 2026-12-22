<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useFirmwareSettingsStore } from '../stores/firmwareSettings'

const store = useFirmwareSettingsStore()
const text = useFieldText('settings.updates.settings')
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
        :field-label="text.label"
      >
        <template #default="{ form, options }">
          <SettingsCard
            :title="$t('settings.updates.settings.sections.firmware')"
            :description="$t('settings.updates.settings.usage')"
          >
            <SelectField
              id="firmware-mirror"
              v-model="form.mirror"
              :label="text.label('mirror')"
              :options="options.mirrors"
              :help="text.help('mirror')"
              name="mirror"
            />
            <SelectField
              id="firmware-flavour"
              v-model="form.flavour"
              :label="text.label('flavour')"
              :options="options.flavours"
              :help="text.help('flavour')"
              name="flavour"
            />
            <SelectField
              id="firmware-type"
              v-model="form.type"
              :label="text.label('type')"
              :options="options.types"
              :help="text.help('type')"
              name="type"
            />
            <TextField
              id="firmware-subscription"
              v-model="form.subscription"
              type="password"
              :label="text.label('subscription')"
              :help="text.help('subscription')"
              name="subscription"
            />
            <CheckField
              id="firmware-reboot"
              v-model="form.reboot"
              :label="text.label('reboot')"
              :help="text.help('reboot')"
              name="reboot"
            />
            <CheckField
              id="firmware-aux"
              v-model="form.aux"
              :label="text.label('aux')"
              :help="text.help('aux')"
              name="aux"
            />
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
