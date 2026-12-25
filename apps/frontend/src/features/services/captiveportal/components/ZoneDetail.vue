<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedFields from '@/features/app/components/form/AdvancedFields.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { zoneModel } from '../models'
import { useCaptivePortalZonesStore } from '../stores/zones'

/**
 * Drawer of a zone (dialogZone.xml); adds one without `id`. Its description
 * names it, so the card has no heading.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useCaptivePortalZonesStore()

const form = useModelForm({
  schema: zoneModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.captivePortalZones,
  idPrefix: 'captive-portal-zone',
  textBase: 'services.captive_portal.zones',
  defaults: true,
  // As upstream's dialog: the allowed origins apply only to "Specific origins".
  applies: { corsOrigins: (zone) => zone.corsPolicy === 'listed' },
})

/** The zone as loaded or last saved, by its description. */
const name = computed(() => form.saved?.description ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="
      id ? t('services.captive_portal.zones.title_one') : t('services.captive_portal.zones.add')
    "
  >
    <FormCard>
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('description')" />
      <InterfacesField v-bind="form.interfaces('interfaces')" />
      <CheckField v-bind="form.check('roaming')" />
      <MultiSelectField v-bind="form.multi('authservers')" />
      <CheckField v-bind="form.check('alwaysSendAccountingReqs')" />
      <SelectField v-bind="form.select('authEnforceGroup')" />
      <TextField
        v-bind="form.text('idletimeout')"
        inputmode="numeric"
      />
      <TextField
        v-bind="form.text('hardtimeout')"
        inputmode="numeric"
      />
      <CheckField v-bind="form.check('concurrentlogins')" />
      <SelectField v-bind="form.select('certificate')" />
      <TextField v-bind="form.text('servername')" />
      <TagSelectField v-bind="form.tags('allowedAddresses')" />
      <SelectField v-bind="form.select('template')" />
      <AdvancedFields
        v-bind="
          form.panel(
            'zoneid',
            'disableRules',
            'corsPolicy',
            'corsOrigins',
            'allowedMACAddresses',
            'extendedPreAuthData'
          )
        "
      >
        <TextField
          v-bind="form.text('zoneid')"
          inputmode="numeric"
        />
        <CheckField v-bind="form.check('disableRules')" />
        <SelectField
          v-if="form.applies('corsPolicy')"
          v-bind="form.select('corsPolicy')"
        />
        <TagSelectField
          v-if="form.applies('corsOrigins')"
          v-bind="form.tags('corsOrigins')"
        />
        <TagSelectField v-bind="form.tags('allowedMACAddresses')" />
        <CheckField v-bind="form.check('extendedPreAuthData')" />
      </AdvancedFields>
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.captive_portal.zones.remove.title')"
      :message="t('services.captive_portal.zones.remove.message')"
      :label="t('services.captive_portal.zones.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
