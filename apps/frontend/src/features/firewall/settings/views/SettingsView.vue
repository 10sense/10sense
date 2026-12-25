<script setup lang="ts">
import { computed, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import SettingsFields from '@/features/app/components/form/SettingsFields.vue'
import type { SettingsModel } from '@/features/app/components/form/settingsLayout'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { firewallPaths } from '../../paths'
import { hiddenFields, settingsSections, type SettingsTab } from '../fields'
import { useFirewallSettingsStore } from '../stores/settings'

/** Upstream's Firewall › Settings (settings.volt, from OPNsense 27.1): the settings of one tab. */
const props = defineProps<{ tab: SettingsTab }>()

const { t } = useTranslation()
const store = useFirewallSettingsStore()
const form = computed(() => store[props.tab])
watch(form, (current) => void current.load(), { immediate: true })

const TEXTS = 'firewall.settings'
const text = useFieldText(TEXTS)
/** The tab's cards, each with the keys of its fields. */
const sections = computed(() =>
  settingsSections[props.tab].map(({ id, fields }) => ({ id, keys: fields.map(({ key }) => key) }))
)
const model = computed<SettingsModel>(() => ({
  fields: settingsSections[props.tab].flatMap((section) => section.fields),
  textBase: TEXTS,
  hidden: hiddenFields,
}))
</script>

<template>
  <TabPage
    sample
    :error="form.loadError"
    :retry="form.load"
  >
    <v-form-column class="default-form-width">
      <!-- Its own form a tab: the messages of a save belong to one. -->
      <SettingsForm
        :key="tab"
        skeleton
        :form="form"
        id-prefix="firewall-settings"
        :model="model"
        :submit-label="t('common.apply')"
      >
        <template #default="{ form: values }">
          <SettingsCard
            v-for="section in sections"
            :key="section.id"
            :title="text.section(section.id)"
          >
            <template
              v-if="section.id === 'packet_filter' && values['filter.disabled'] === false"
              #notice
            >
              <v-alert
                color="warning"
                class="mb-3"
              >
                {{ t('firewall.settings.filtering_off') }}
              </v-alert>
            </template>
            <SettingsFields :keys="section.keys" />
          </SettingsCard>
          <SettingsCard
            v-if="tab === 'nat'"
            :title="t('firewall.settings.source_nat.title')"
            :description="t('firewall.settings.source_nat.text')"
          >
            <template #actions>
              <v-btn
                color="primary"
                variant="text"
                :to="firewallPaths.natSourceNat"
              >
                {{ t('firewall.settings.source_nat.open') }}
              </v-btn>
            </template>
          </SettingsCard>
        </template>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
