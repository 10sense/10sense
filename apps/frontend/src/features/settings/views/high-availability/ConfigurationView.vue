<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { useHasyncStore } from '../../stores/high-availability/hasync'

const store = useHasyncStore()
const text = useFieldText('settings.high_availability.configuration')
onMounted(() => void store.settings.load())
</script>

<template>
  <SettingsPage
    page="high-availability"
    :error="store.settings.loadError"
    :retry="store.settings.load"
  >
    <SettingsForm
      :form="store.settings"
      id-prefix="hasync"
      :field-label="text.label"
    >
      <template #default="{ form, options, errors }">
        <SettingsCard :title="$t('settings.high_availability.configuration.sections.state_sync')">
          <SelectField
            id="hasync-pfsyncinterface"
            v-model="form.pfsyncinterface"
            :label="text.label('pfsyncinterface')"
            :options="options.interfaces"
            :help="text.help('pfsyncinterface')"
            :error="errors.pfsyncinterface"
          />
          <TextField
            id="hasync-pfsyncpeerip"
            v-model="form.pfsyncpeerip"
            :label="text.label('pfsyncpeerip')"
            :placeholder="text.placeholder('pfsyncpeerip')"
            :help="text.help('pfsyncpeerip')"
            :error="errors.pfsyncpeerip"
          />
          <CheckField
            id="hasync-disablepreempt"
            v-model="form.disablepreempt"
            :label="text.label('disablepreempt')"
            :help="text.help('disablepreempt')"
            :error="errors.disablepreempt"
          />
          <CheckField
            id="hasync-disconnectppps"
            v-model="form.disconnectppps"
            :label="text.label('disconnectppps')"
            :help="text.help('disconnectppps')"
            :error="errors.disconnectppps"
          />
          <CheckField
            id="hasync-pfsyncdefer"
            v-model="form.pfsyncdefer"
            :label="text.label('pfsyncdefer')"
            :help="text.help('pfsyncdefer')"
            :error="errors.pfsyncdefer"
          />
        </SettingsCard>
        <SettingsCard :title="$t('settings.high_availability.configuration.sections.config_sync')">
          <TextField
            id="hasync-synchronizetoip"
            v-model="form.synchronizetoip"
            :label="text.label('synchronizetoip')"
            :help="text.help('synchronizetoip')"
            :error="errors.synchronizetoip"
          />
          <TextField
            id="hasync-username"
            v-model="form.username"
            :label="text.label('username')"
            :help="text.help('username')"
            :error="errors.username"
          />
          <TextField
            id="hasync-password"
            v-model="form.password"
            type="password"
            :label="text.label('password')"
            :placeholder="text.placeholder('password')"
            :help="text.help('password')"
            :error="errors.password"
          />
          <CheckField
            id="hasync-verifypeer"
            v-model="form.verifypeer"
            :label="text.label('verifypeer')"
            :help="text.help('verifypeer')"
            :error="errors.verifypeer"
          />
          <MultiSelectField
            id="hasync-syncitems"
            v-model="form.syncitems"
            :label="text.label('syncitems')"
            :options="options.services"
            :help="text.help('syncitems')"
            :error="errors.syncitems"
          />
        </SettingsCard>
      </template>
    </SettingsForm>
  </SettingsPage>
</template>
