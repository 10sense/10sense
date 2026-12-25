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
import { queueModel } from '../models'
import { useShaperStore } from '../stores/shaper'

/** Drawer of a queue (dialogQueue.xml); adds one without `id`. Its pipe is one of the pipes. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useShaperStore().queues

const form = useModelForm({
  schema: queueModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.shaperQueues,
  idPrefix: 'firewall-shaper-queue',
  textBase: 'firewall.shaper.queues',
  name: (saved) => saved.description,
  removal,
  defaults: true,
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <CheckField v-bind="form.check('enabled')" />
      <SelectField v-bind="form.select('pipe')" />
      <TextField v-bind="form.text('weight')" />
      <SelectField v-bind="form.select('mask')" />
      <CheckField v-bind="form.check('codel_enable')" />
      <CheckField v-bind="form.check('pie_enable')" />
      <TextField v-bind="form.text('description')" />
      <AdvancedFields
        v-bind="form.panel('buckets', 'codel_target', 'codel_interval', 'codel_ecn_enable')"
      >
        <TextField v-bind="form.text('buckets')" />
        <TextField v-bind="form.text('codel_target')" />
        <TextField v-bind="form.text('codel_interval')" />
        <CheckField v-bind="form.check('codel_ecn_enable')" />
      </AdvancedFields>
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
