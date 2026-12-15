<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { useFirmwareSettingsStore } from '../../stores/updates/firmwareSettings'

const store = useFirmwareSettingsStore()
const text = useFieldText('settings.updates.settings')
onMounted(() => void store.settings.load())
</script>

<template>
  <SettingsPage
    page="updates"
    :error="store.settings.loadError"
    :retry="store.settings.load"
  >
    <SettingsForm
      :form="store.settings"
      id-prefix="firmware"
      :field-label="text.label"
    >
      <template #default="{ form, options, errors }">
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
            :error="errors.mirror"
          />
          <SelectField
            id="firmware-flavour"
            v-model="form.flavour"
            :label="text.label('flavour')"
            :options="options.flavours"
            :help="text.help('flavour')"
            :error="errors.flavour"
          />
          <SelectField
            id="firmware-type"
            v-model="form.type"
            :label="text.label('type')"
            :options="options.types"
            :help="text.help('type')"
            :error="errors.type"
          />
          <TextField
            id="firmware-subscription"
            v-model="form.subscription"
            type="password"
            :label="text.label('subscription')"
            :help="text.help('subscription')"
            :error="errors.subscription"
          />
          <CheckField
            id="firmware-reboot"
            v-model="form.reboot"
            :label="text.label('reboot')"
            :help="text.help('reboot')"
            :error="errors.reboot"
          />
          <CheckField
            id="firmware-aux"
            v-model="form.aux"
            :label="text.label('aux')"
            :help="text.help('aux')"
            :error="errors.aux"
          />
        </SettingsCard>
      </template>
    </SettingsForm>
  </SettingsPage>
</template>
