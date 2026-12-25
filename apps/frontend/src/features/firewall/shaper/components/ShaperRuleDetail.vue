<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedFields from '@/features/app/components/form/AdvancedFields.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { firewallPaths } from '../../paths'
import { shaperRuleModel } from '../models'
import { useShaperStore } from '../stores/shaper'

/**
 * Drawer of a shaper rule (dialogRule.xml); adds one without `id`. Its target
 * is a pipe or a queue; its source and destination are typed networks.
 */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useShaperStore().rules

const form = useModelForm({
  schema: shaperRuleModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.shaperRules,
  idPrefix: 'firewall-shaper-rule',
  textBase: 'firewall.shaper.rules',
  // Its description, else its sequence.
  name: ({ description, sequence }) => description || `#${sequence}`,
  removal,
  defaults: true,
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('sequence')" />
      <SelectField v-bind="form.select('interface')" />
      <SelectField v-bind="form.select('proto')" />
      <TagSelectField v-bind="form.tags('source')" />
      <CheckField v-bind="form.check('source_not')" />
      <TextField v-bind="form.text('src_port')" />
      <TagSelectField v-bind="form.tags('destination')" />
      <CheckField v-bind="form.check('destination_not')" />
      <TextField v-bind="form.text('dst_port')" />
      <SelectField v-bind="form.select('target')" />
      <TextField v-bind="form.text('description')" />
      <AdvancedFields v-bind="form.panel('interface2', 'iplen', 'dscp', 'direction')">
        <SelectField v-bind="form.select('interface2')" />
        <TextField v-bind="form.text('iplen')" />
        <TagSelectField v-bind="form.multi('dscp')" />
        <SelectField v-bind="form.select('direction')" />
      </AdvancedFields>
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
