<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { blocklistModel } from '../models'
import { useUnboundBlocklistsStore } from '../stores/blocklists'

/** Drawer of a blocklist policy (dnsbl.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useUnboundBlocklistsStore()

const form = useModelForm({
  schema: blocklistModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.unboundBlocklists,
  idPrefix: 'unbound-blocklist',
  textBase: 'services.unbound.blocklists',
})

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, form.saved?.description ?? ''))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('services.unbound.blocklists.title_one') : t('services.unbound.blocklists.add')"
  >
    <FormCard>
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('description')" />
      <TagSelectField v-bind="form.tags('type')" />
      <TagSelectField
        v-if="form.revealed('lists')"
        v-bind="form.tags('lists')"
      />
      <TagSelectField v-bind="form.tags('allowlists')" />
      <TagSelectField v-bind="form.tags('blocklists')" />
      <TagSelectField v-bind="form.tags('wildcards')" />
      <TagSelectField v-bind="form.tags('source_nets')" />
      <TextField
        v-if="form.revealed('cache_ttl')"
        v-bind="form.text('cache_ttl')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('address')"
        v-bind="form.text('address')"
      />
      <CheckField
        v-if="form.revealed('nxdomain')"
        v-bind="form.check('nxdomain')"
      />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.unbound.blocklists.remove.title')"
      :message="t('services.unbound.blocklists.remove.message')"
      :label="t('services.unbound.blocklists.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
