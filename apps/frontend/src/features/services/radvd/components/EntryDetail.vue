<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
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
})

/** The entry as loaded or last saved, by its interface's name. */
const name = computed(() => (form.saved ? entryName(form.saved) : ''))

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="
      id
        ? t('services.router_advertisements.entries.title_one')
        : t('services.router_advertisements.entries.add')
    "
  >
    <FormCard>
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <CheckField v-bind="form.check('enabled')" />
      <SelectField v-bind="form.select('interface')" />
      <SelectField
        v-if="form.revealed('Base6Interface')"
        v-bind="form.select('Base6Interface')"
      />
      <SelectField v-bind="form.select('mode')" />
      <TextField
        v-bind="form.text('MinRtrAdvInterval')"
        inputmode="numeric"
      />
      <TextField
        v-bind="form.text('MaxRtrAdvInterval')"
        inputmode="numeric"
      />
      <SelectField
        v-if="form.revealed('AdvDefaultPreference')"
        v-bind="form.select('AdvDefaultPreference')"
      />
      <SelectField
        v-if="form.revealed('DeprecatePrefix')"
        v-bind="form.select('DeprecatePrefix')"
      />
      <SelectField
        v-if="form.revealed('RemoveAdvOnExit')"
        v-bind="form.select('RemoveAdvOnExit')"
      />
      <TextField
        v-if="form.revealed('AdvDefaultLifetime')"
        v-bind="form.text('AdvDefaultLifetime')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('AdvPreferredLifetime')"
        v-bind="form.text('AdvPreferredLifetime')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('AdvValidLifetime')"
        v-bind="form.text('AdvValidLifetime')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('AdvRASrcAddress')"
        v-bind="form.text('AdvRASrcAddress')"
      />
      <TextField
        v-if="form.revealed('nat64prefix')"
        v-bind="form.text('nat64prefix')"
      />
      <TextField
        v-if="form.revealed('nat64prefixLifetime')"
        v-bind="form.text('nat64prefixLifetime')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('AdvLinkMTU')"
        v-bind="form.text('AdvLinkMTU')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('AdvCurHopLimit')"
        v-bind="form.text('AdvCurHopLimit')"
        inputmode="numeric"
      />

      <FormGroup :title="t('services.router_advertisements.entries.sections.dns')">
        <CheckField
          v-if="form.revealed('dns')"
          v-bind="form.check('dns')"
        />
        <TagSelectField v-bind="form.tags('RDNSS')" />
        <TextField
          v-if="form.revealed('AdvRDNSSLifetime')"
          v-bind="form.text('AdvRDNSSLifetime')"
          inputmode="numeric"
        />
        <TagSelectField v-bind="form.tags('DNSSL')" />
        <TextField
          v-if="form.revealed('AdvDNSSLLifetime')"
          v-bind="form.text('AdvDNSSLLifetime')"
          inputmode="numeric"
        />
      </FormGroup>

      <FormGroup :title="t('services.router_advertisements.entries.sections.routes')">
        <TagSelectField v-bind="form.tags('routes')" />
        <TextField
          v-if="form.revealed('AdvRouteLifetime')"
          v-bind="form.text('AdvRouteLifetime')"
          inputmode="numeric"
        />
        <SelectField
          v-if="form.revealed('RemoveRoute')"
          v-bind="form.select('RemoveRoute')"
        />
      </FormGroup>
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.router_advertisements.entries.remove.title')"
      :message="t('services.router_advertisements.entries.remove.message')"
      :label="t('services.router_advertisements.entries.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
