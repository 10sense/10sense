<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { useRoute } from 'vue-router'
import EnabledSwitch from '@/features/app/components/record/EnabledSwitch.vue'

import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import RecordForm from '@/features/app/components/record/RecordForm.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { servicesPaths } from '../../paths'
import { aliasModel } from '../models'
import { useUnboundAliasesStore } from '../stores/aliases'

/**
 * Drawer of an alias of a host override (dialogHostAlias.xml), over the
 * overrides; adds one without `id`, on the override given as `?host=`.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const store = useUnboundAliasesStore()
const { editor, removal } = store
// Before the drawer reads the new record.
const host = useRoute().query.host
store.newFor = typeof host === 'string' ? host : null

const form = useRecordForm({
  schema: aliasModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.unboundOverrides,
  idPrefix: 'unbound-alias',
  textBase: 'services.unbound.aliases',
})

/** The alias as loaded or last saved, by its hostname and domain. */
const name = computed(() =>
  form.saved ? [form.saved.hostname, form.saved.domain].filter(Boolean).join('.') : ''
)

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <RecordForm
    :form="form"
    :title="id ? t('services.unbound.aliases.title_one') : t('services.unbound.aliases.add')"
  >
    <RecordHeading :name="name">
      <template #headerControl>
        <EnabledSwitch v-bind="form.check('enabled')" />
      </template>
    </RecordHeading>
    <FormCard>
      <TextField v-bind="form.text('description')" />
      <SelectField v-bind="form.select('host')" />
      <TextField v-bind="form.text('hostname')" />
      <TextField v-bind="form.text('domain')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.unbound.aliases.remove.title')"
      :message="t('services.unbound.aliases.remove.message')"
      :label="t('services.unbound.aliases.remove.label')"
      @confirm="remove(id)"
    />
  </RecordForm>
</template>
