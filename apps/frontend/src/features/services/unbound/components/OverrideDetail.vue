<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import EnabledSwitch from './EnabledSwitch.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { hostModel, type HostForm } from '../models'
import { fqdn, useUnboundOverridesStore } from '../stores/overrides'

/** Drawer of a host override (upstream's dialogHostOverride.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useUnboundOverridesStore()

/** Upstream's dialog shows only the fields of the record's type. */
const types = {
  address: ['A', 'AAAA'],
  mx: ['MX'],
  txt: ['TXT'],
}
const forTypes = (shown: readonly string[]) => (draft: HostForm) => shown.includes(draft.rr)

const form = useModelForm({
  schema: hostModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.unboundOverrides,
  idPrefix: 'unbound-override',
  textBase: 'services.unbound.overrides',
  name: (saved) => fqdn({ hostname: saved.hostname, domain: saved.domain }),
  removal,
  applies: {
    mxprio: forTypes(types.mx),
    mx: forTypes(types.mx),
    server: forTypes(types.address),
    txtdata: forTypes(types.txt),
    addptr: forTypes(types.address),
  },
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <RecordHeading :name="form.name">
      <template #headerControl>
        <EnabledSwitch v-bind="form.check('enabled')" />
      </template>
    </RecordHeading>
    <SectionCard>
      <TextField v-bind="form.text('description')" />
      <TextField v-bind="form.text('hostname')" />
      <TextField v-bind="form.text('domain')" />
      <SelectField v-bind="form.select('rr')" />
      <TextField
        v-if="form.applies('mxprio')"
        v-bind="form.text('mxprio')"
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
      <TextField v-bind="form.text('ttl')" />
      <CheckField
        v-if="form.applies('addptr')"
        v-bind="form.check('addptr')"
      />
      <TagSelectField v-bind="form.tags('aliases')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
