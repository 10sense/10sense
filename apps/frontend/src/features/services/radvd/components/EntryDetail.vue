<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedFields from '@/features/app/components/form/AdvancedFields.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormGroup from '@/features/app/components/record/FormGroup.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { entryModel } from '../models'
import { useRadvdEntriesStore } from '../stores/entries'

/**
 * Drawer of an interface's router advertisements (dialogEntry.xml), under the
 * form's headers; adds one without `id`.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal, entryName } = useRadvdEntriesStore()

const form = useModelForm({
  schema: entryModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.routerAdvertisementsInterfaces,
  idPrefix: 'radvd-entry',
  textBase: 'services.router_advertisements.entries',
  name: entryName,
  removal,
  defaults: true,
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <RecordHeading
        v-if="form.name"
        :name="form.name"
      />
      <CheckField v-bind="form.check('enabled')" />
      <SelectField v-bind="form.select('interface')" />
      <SelectField v-bind="form.select('mode')" />
      <TextField v-bind="form.text('MinRtrAdvInterval')" />
      <TextField v-bind="form.text('MaxRtrAdvInterval')" />

      <FormGroup :title="t('services.router_advertisements.entries.sections.dns')">
        <TagSelectField v-bind="form.tags('RDNSS')" />
        <TagSelectField v-bind="form.tags('DNSSL')" />
      </FormGroup>

      <FormGroup :title="t('services.router_advertisements.entries.sections.routes')">
        <TagSelectField v-bind="form.tags('routes')" />
      </FormGroup>
      <AdvancedFields
        v-bind="
          form.panel(
            'Base6Interface',
            'AdvDefaultPreference',
            'DeprecatePrefix',
            'RemoveAdvOnExit',
            'AdvDefaultLifetime',
            'AdvPreferredLifetime',
            'AdvValidLifetime',
            'AdvRASrcAddress',
            'nat64prefix',
            'nat64prefixLifetime',
            'AdvLinkMTU',
            'AdvCurHopLimit',
            'dns',
            'AdvRDNSSLifetime',
            'AdvDNSSLLifetime',
            'AdvRouteLifetime',
            'RemoveRoute'
          )
        "
      >
        <SelectField v-bind="form.select('Base6Interface')" />
        <SelectField v-bind="form.select('AdvDefaultPreference')" />
        <SelectField v-bind="form.select('DeprecatePrefix')" />
        <SelectField v-bind="form.select('RemoveAdvOnExit')" />
        <TextField v-bind="form.text('AdvDefaultLifetime')" />
        <TextField v-bind="form.text('AdvPreferredLifetime')" />
        <TextField v-bind="form.text('AdvValidLifetime')" />
        <TextField v-bind="form.text('AdvRASrcAddress')" />
        <TextField v-bind="form.text('nat64prefix')" />
        <TextField v-bind="form.text('nat64prefixLifetime')" />
        <TextField v-bind="form.text('AdvLinkMTU')" />
        <TextField v-bind="form.text('AdvCurHopLimit')" />
        <CheckField v-bind="form.check('dns')" />
        <TextField v-bind="form.text('AdvRDNSSLifetime')" />
        <TextField v-bind="form.text('AdvDNSSLLifetime')" />
        <TextField v-bind="form.text('AdvRouteLifetime')" />
        <SelectField v-bind="form.select('RemoveRoute')" />
      </AdvancedFields>
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
