<script setup lang="ts">
import { onMounted, shallowRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import ActionError from '@/features/app/components/ActionError.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import ModelFields from '@/features/app/components/form/ModelFields.vue'
import { shownFields } from '@/features/app/components/form/shownFields'
import SettingsAdvancedSwitch from '@/features/app/components/SettingsAdvancedSwitch.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import type { FieldGroup, ModelValues } from '@/lib/modelForm'
import VpnPage from '../../components/VpnPage.vue'
import { settingsGroups } from '../fields'
import { useIpsecSettingsStore } from '../stores/settings'

/**
 * IPsec's "Mobile & Advanced Settings": a card per tab, and per header, of
 * upstream's form, then the generated swanctl.conf to download. Saving waits
 * for IPsec's Apply.
 */
const { form, swanctl } = useIpsecSettingsStore()
const { t } = useTranslation()
const text = useFieldText('vpn.ipsec_settings')
onMounted(() => void form.load())

const advanced = shallowRef(false)

/** A card shows when it has a field to show. */
const isShown = (group: FieldGroup, values: ModelValues, errors: Record<string, string>) =>
  shownFields(group.fields, { values, errors, advanced: advanced.value }).length > 0
</script>

<template>
  <VpnPage
    page="ipsec"
    :error="form.loadError"
    :retry="form.load"
  >
    <SettingsForm
      skeleton
      :form="form"
      id-prefix="ipsec-settings"
      :field-label="text.label"
    >
      <template #default="{ form: values, options, errors, required, valid }">
        <SettingsAdvancedSwitch
          id="ipsec-settings-advanced"
          v-model="advanced"
        />
        <template
          v-for="group in settingsGroups"
          :key="group.id"
        >
          <SettingsCard
            v-if="isShown(group, values, errors)"
            :title="text.section(group.id)"
          >
            <ModelFields
              :fields="group.fields"
              :values="values"
              :options="options"
              :errors="errors"
              :required="required"
              :valid="valid"
              id-prefix="ipsec-settings"
              text-base="vpn.ipsec_settings"
              :advanced="advanced"
              @update="(key, value) => (values[key] = value)"
            />
          </SettingsCard>
        </template>
        <SettingsCard
          :title="text.section('swanctl')"
          :description="t('vpn.ipsec_settings.swanctl.description')"
        >
          <ActionError :action="swanctl" />
          <ConfirmingButton
            variant="tonal"
            :title="t('vpn.ipsec_settings.swanctl.confirm.title')"
            :message="t('vpn.ipsec_settings.swanctl.confirm.message')"
            :confirm-label="t('vpn.ipsec_settings.swanctl.download')"
            :loading="swanctl.busy"
            :disabled="swanctl.busy"
            @confirm="swanctl.run()"
            >{{ t('vpn.ipsec_settings.swanctl.download') }}</ConfirmingButton
          >
        </SettingsCard>
      </template>
    </SettingsForm>
  </VpnPage>
</template>
