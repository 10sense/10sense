<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { firewallPaths } from '../../paths'
import { queueModel } from '../models'
import { useShaperStore } from '../stores/shaper'

/** Drawer of a queue (dialogQueue.xml); adds one without `id`. Its pipe is one of the pipes. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useShaperStore().queues

const form = useModelForm({
  schema: queueModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.shaperQueues,
  idPrefix: 'firewall-shaper-queue',
  textBase: 'firewall.shaper.queues',
})

/** The queue as loaded or last saved, by its description. */
const name = computed(() => form.saved?.description ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('firewall.shaper.queues.title_one') : t('firewall.shaper.queues.new')"
  >
    <FormCard>
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <CheckField v-bind="form.check('enabled')" />
      <SelectField v-bind="form.select('pipe')" />
      <TextField
        v-bind="form.text('weight')"
        inputmode="numeric"
      />
      <SelectField v-bind="form.select('mask')" />
      <TextField
        v-if="form.revealed('buckets')"
        v-bind="form.text('buckets')"
        inputmode="numeric"
      />
      <CheckField v-bind="form.check('codel_enable')" />
      <TextField
        v-if="form.revealed('codel_target')"
        v-bind="form.text('codel_target')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('codel_interval')"
        v-bind="form.text('codel_interval')"
        inputmode="numeric"
      />
      <CheckField
        v-if="form.revealed('codel_ecn_enable')"
        v-bind="form.check('codel_ecn_enable')"
      />
      <CheckField v-bind="form.check('pie_enable')" />
      <TextField v-bind="form.text('description')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('firewall.shaper.queues.remove.title')"
      :message="t('firewall.shaper.queues.remove.message')"
      :label="t('firewall.shaper.queues.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
