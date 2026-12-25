<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedFields from '@/features/app/components/form/AdvancedFields.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { blocklistModel } from '../models'
import { useUnboundBlocklistsStore } from '../stores/blocklists'

/** Drawer of a blocklist policy (dnsbl.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useUnboundBlocklistsStore()

const form = useModelForm({
  schema: blocklistModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.unboundBlocklists,
  idPrefix: 'unbound-blocklist',
  textBase: 'services.unbound.blocklists',
  name: (saved) => saved.description,
  removal,
  defaults: true,
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('description')" />
      <TagSelectField v-bind="form.tags('type')" />
      <TagSelectField v-bind="form.tags('allowlists')" />
      <TagSelectField v-bind="form.tags('blocklists')" />
      <TagSelectField v-bind="form.tags('wildcards')" />
      <TagSelectField v-bind="form.tags('source_nets')" />
      <AdvancedFields v-bind="form.panel('lists', 'cache_ttl', 'address', 'nxdomain')">
        <TagSelectField v-bind="form.tags('lists')" />
        <TextField v-bind="form.text('cache_ttl')" />
        <TextField v-bind="form.text('address')" />
        <CheckField v-bind="form.check('nxdomain')" />
      </AdvancedFields>
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
