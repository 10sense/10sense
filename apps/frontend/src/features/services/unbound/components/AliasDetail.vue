<script setup lang="ts">
import { useRoute } from 'vue-router'
import EnabledSwitch from './EnabledSwitch.vue'

import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { aliasModel } from '../models'
import { useUnboundAliasesStore } from '../stores/aliases'

/**
 * Drawer of an alias of a host override (dialogHostAlias.xml), over the
 * overrides; adds one without `id`, on the override given as `?host=`.
 */
const props = defineProps<{ id?: string }>()

const store = useUnboundAliasesStore()
const { editor, removal } = store
// Before the drawer reads the new record.
const host = useRoute().query.host
store.newFor = typeof host === 'string' ? host : null

const form = useModelForm({
  schema: aliasModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.unboundOverrides,
  idPrefix: 'unbound-alias',
  textBase: 'services.unbound.aliases',
  name: (saved) => [saved.hostname, saved.domain].filter(Boolean).join('.'),
  removal,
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
      <SelectField v-bind="form.select('host')" />
      <TextField v-bind="form.text('hostname')" />
      <TextField v-bind="form.text('domain')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
