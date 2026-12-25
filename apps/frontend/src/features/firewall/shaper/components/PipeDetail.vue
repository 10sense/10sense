<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedFields from '@/features/app/components/form/AdvancedFields.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { firewallPaths } from '../../paths'
import { pipeModel } from '../models'
import { useShaperStore } from '../stores/shaper'

/** Drawer of a pipe (dialogPipe.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useShaperStore().pipes

const form = useModelForm({
  schema: pipeModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.shaperPipes,
  idPrefix: 'firewall-shaper-pipe',
  textBase: 'firewall.shaper.pipes',
  name: (saved) => saved.description,
  removal,
  defaults: true,
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('bandwidth')" />
      <SelectField v-bind="form.select('bandwidthMetric')" />
      <SelectField v-bind="form.select('mask')" />
      <CheckField v-bind="form.check('codel_enable')" />
      <CheckField v-bind="form.check('pie_enable')" />
      <TextField v-bind="form.text('description')" />
      <AdvancedFields
        v-bind="
          form.panel(
            'queue',
            'buckets',
            'scheduler',
            'codel_target',
            'codel_interval',
            'codel_ecn_enable',
            'fqcodel_quantum',
            'fqcodel_limit',
            'fqcodel_flows',
            'delay'
          )
        "
      >
        <TextField v-bind="form.text('queue')" />
        <TextField v-bind="form.text('buckets')" />
        <SelectField v-bind="form.select('scheduler')" />
        <TextField v-bind="form.text('codel_target')" />
        <TextField v-bind="form.text('codel_interval')" />
        <CheckField v-bind="form.check('codel_ecn_enable')" />
        <TextField v-bind="form.text('fqcodel_quantum')" />
        <TextField v-bind="form.text('fqcodel_limit')" />
        <TextField v-bind="form.text('fqcodel_flows')" />
        <TextField v-bind="form.text('delay')" />
      </AdvancedFields>
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
