<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { aclModel } from '../models'
import { useUnboundAclsStore } from '../stores/acls'

/** Drawer of an access list (dialogAcl.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useUnboundAclsStore()

const form = useModelForm({
  schema: aclModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.unboundAcls,
  idPrefix: 'unbound-acl',
  textBase: 'services.unbound.acls',
})

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, form.saved?.name ?? ''))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('services.unbound.acls.title_one') : t('services.unbound.acls.add')"
  >
    <!-- No heading: the name is the second field. -->
    <FormCard>
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('name')" />
      <TextField v-bind="form.text('description')" />
      <SelectField v-bind="form.select('action')" />
      <TagSelectField v-bind="form.tags('networks')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.unbound.acls.remove.title')"
      :message="t('services.unbound.acls.remove.message')"
      :label="t('services.unbound.acls.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
