<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import EnabledSwitch from '@/features/app/components/record/EnabledSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import RecordForm from '@/features/app/components/record/RecordForm.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { createPath, servicesPaths } from '../../paths'
import { hostModel, type HostForm } from '../models'
import { fqdn, useUnboundOverridesStore } from '../stores/overrides'

/** Drawer of a host override (upstream's dialogHostOverride.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useUnboundOverridesStore()

/** Upstream's dialog shows only the fields of the record's type. */
const types = {
  address: ['A', 'AAAA'],
  mx: ['MX'],
  txt: ['TXT'],
}
const forTypes = (shown: readonly string[]) => (draft: HostForm) => shown.includes(draft.rr)

const form = useRecordForm({
  schema: hostModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.unboundOverrides,
  idPrefix: 'unbound-override',
  textBase: 'services.unbound.overrides',
  applies: {
    mxprio: forTypes(types.mx),
    mx: forTypes(types.mx),
    server: forTypes(types.address),
    txtdata: forTypes(types.txt),
    addptr: forTypes(types.address),
  },
})

/** The override as loaded or last saved, by its FQDN. */
const name = computed(() =>
  form.saved ? fqdn({ hostname: form.saved.hostname, domain: form.saved.domain }) : ''
)

/** A new alias of this override: its own description, unlike the Aliases field. */
const addAlias = (host: string) => ({
  path: createPath(servicesPaths.unboundAliases),
  query: { host },
})

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <RecordForm :form="form"
    :title="id ? t('services.unbound.overrides.title_one') : t('services.unbound.overrides.add')">
    <RecordHeading :name="name">
      <template #headerControl>
        <EnabledSwitch v-bind="form.check('enabled')" />
      </template>
    </RecordHeading>
    <FormCard>
        <TextField v-bind="form.text('description')" />
        <TextField v-bind="form.text('hostname')" />
        <TextField v-bind="form.text('domain')" />
        <SelectField v-bind="form.select('rr')" />
      <TextField
        v-if="form.applies('mxprio')"
        v-bind="form.text('mxprio')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.applies('mx')"
        v-bind="form.text('mx')"
      />
      <TextField
        v-if="form.applies('server')"
        v-bind="form.text('server')"
      />
      <TextField
        v-if="form.applies('txtdata')"
        v-bind="form.text('txtdata')"
      />
      <TextField
        v-bind="form.text('ttl')"
        inputmode="numeric"
      />
      <CheckField
        v-if="form.applies('addptr')"
        v-bind="form.check('addptr')"
      />
        <TagSelectField v-bind="form.tags('aliases')" />
    </FormCard>

    <!-- FIXME remove this. when clicked, the drawer detail navigates away to the alias detail drawer, leaving the override from 
     unsaved. the Add alias button must be shown instead in overridesview as an action button next to 'Add override' -->
    <AddButton
      v-if="id"
      class="mb-3"
      :to="addAlias(id)"
    >
      {{ t('services.unbound.aliases.add') }}
    </AddButton>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.unbound.overrides.remove.title')"
      :message="t('services.unbound.overrides.remove.message')"
      :label="t('services.unbound.overrides.remove.label')"
      @confirm="remove(id)"
    />
  </RecordForm>
</template>
