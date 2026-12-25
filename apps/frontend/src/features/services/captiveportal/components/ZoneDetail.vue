<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedFields from '@/features/app/components/form/AdvancedFields.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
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

const { editor, removal } = useCaptivePortalZonesStore()

const form = useModelForm({
  schema: zoneModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.captivePortalZones,
  idPrefix: 'captive-portal-zone',
  textBase: 'services.captive_portal.zones',
  name: (saved) => saved.description,
  removal,
  defaults: true,
  // As upstream's dialog: the allowed origins apply only to "Specific origins".
  applies: { corsOrigins: (zone) => zone.corsPolicy === 'listed' },
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('description')" />
      <InterfacesField v-bind="form.interfaces('interfaces')" />
      <CheckField v-bind="form.check('roaming')" />
      <MultiSelectField v-bind="form.multi('authservers')" />
      <CheckField v-bind="form.check('alwaysSendAccountingReqs')" />
      <SelectField v-bind="form.select('authEnforceGroup')" />
      <TextField v-bind="form.text('idletimeout')" />
      <TextField v-bind="form.text('hardtimeout')" />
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
        <TextField v-bind="form.text('zoneid')" />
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
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
