<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedFields from '@/features/app/components/form/AdvancedFields.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { firewallPaths } from '../../paths'
import { pipeModel } from '../models'
import { useShaperStore } from '../stores/shaper'

/** Drawer of a pipe (dialogPipe.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useShaperStore().pipes

const form = useModelForm({
  schema: pipeModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.shaperPipes,
  idPrefix: 'firewall-shaper-pipe',
  textBase: 'firewall.shaper.pipes',
  defaults: true,
})

/** The pipe as loaded or last saved, by its description. */
const name = computed(() => form.saved?.description ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('firewall.shaper.pipes.title_one') : t('firewall.shaper.pipes.new')"
  >
    <FormCard>
      <CheckField v-bind="form.check('enabled')" />
      <TextField
        v-bind="form.text('bandwidth')"
        inputmode="numeric"
      />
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
        <TextField
          v-bind="form.text('queue')"
          inputmode="numeric"
        />
        <TextField
          v-bind="form.text('buckets')"
          inputmode="numeric"
        />
        <SelectField v-bind="form.select('scheduler')" />
        <TextField
          v-bind="form.text('codel_target')"
          inputmode="numeric"
        />
        <TextField
          v-bind="form.text('codel_interval')"
          inputmode="numeric"
        />
        <CheckField v-bind="form.check('codel_ecn_enable')" />
        <TextField
          v-bind="form.text('fqcodel_quantum')"
          inputmode="numeric"
        />
        <TextField
          v-bind="form.text('fqcodel_limit')"
          inputmode="numeric"
        />
        <TextField
          v-bind="form.text('fqcodel_flows')"
          inputmode="numeric"
        />
        <TextField
          v-bind="form.text('delay')"
          inputmode="numeric"
        />
      </AdvancedFields>
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('firewall.shaper.pipes.remove.title')"
      :message="t('firewall.shaper.pipes.remove.message')"
      :label="t('firewall.shaper.pipes.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
