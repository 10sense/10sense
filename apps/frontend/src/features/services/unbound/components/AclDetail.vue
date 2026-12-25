<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { aclModel } from '../models'
import { useUnboundAclsStore } from '../stores/acls'

/** Drawer of an access list (dialogAcl.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useUnboundAclsStore()

const form = useModelForm({
  schema: aclModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.unboundAcls,
  idPrefix: 'unbound-acl',
  textBase: 'services.unbound.acls',
  name: (saved) => saved.name,
  removal,
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <!-- No heading: the name is the second field. -->
    <SectionCard>
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('name')" />
      <TextField v-bind="form.text('description')" />
      <SelectField v-bind="form.select('action')" />
      <TagSelectField v-bind="form.tags('networks')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
