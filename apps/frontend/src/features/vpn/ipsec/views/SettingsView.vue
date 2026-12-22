<script setup lang="ts">
import { mdiDownload } from '@mdi/js'
import { onMounted, shallowRef } from 'vue'
import type { ParseKeys } from 'i18next'
import { useTranslation } from 'i18next-vue'
import ActionError from '@/features/app/components/ActionError.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import ModelFields from '@/features/app/components/form/ModelFields.vue'
import { shownFields } from '@/features/app/components/form/shownFields'
import AdvancedSwitch from '@/features/app/components/form/AdvancedSwitch.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import type { FieldGroup, ModelValues } from '@/lib/modelForm'
import TabPage from '@/features/app/components/TabPage.vue'
import { settingsGroups } from '../fields'
import { useIpsecSettingsStore } from '../stores/settings'

/**
 * IPsec's "Mobile & Advanced Settings": a card per tab, and per header, of
 * upstream's form, then the generated swanctl.conf to download. Saving waits
 * for IPsec's Apply.
 */
const { form, swanctl } = useIpsecSettingsStore()
const { t, i18next } = useTranslation()
const text = useFieldText('vpn.ipsec_settings')
onMounted(() => void form.load())

const advanced = shallowRef(false)

const descriptionKey = (id: string) => `vpn.ipsec_settings.section_descriptions.${id}` as ParseKeys

/**
 * The sentence under a card's title, where the catalog has one. The key is a
 * call, not a variable: `exists` narrows a variable, and narrowing a union of
 * every catalog key overflows the type checker (as `useFieldText` avoids).
 */
const sectionDescription = (id: string) =>
  i18next.exists(descriptionKey(id)) ? t(descriptionKey(id)) : undefined

/** A card shows when it has a field to show. */
const isShown = (group: FieldGroup, values: ModelValues, errors: Record<string, string>) =>
  shownFields(group.fields, { values, errors, advanced: advanced.value }).length > 0
</script>

<template>
  <TabPage
    :error="form.loadError"
    :retry="form.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        skeleton
        :form="form"
        id-prefix="ipsec-settings"
        :field-label="text.label"
      >
        <template #default="{ form: values, options, errors, required, valid }">
          <AdvancedSwitch
            id="ipsec-settings-advanced"
            v-model="advanced"
            pinned
          />
          <template
            v-for="group in settingsGroups"
            :key="group.id"
          >
            <SettingsCard
              v-if="isShown(group, values, errors)"
              :title="text.section(group.id)"
              :description="sectionDescription(group.id)"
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
              :prepend-icon="mdiDownload"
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
    </v-form-column>
  </TabPage>
</template>
