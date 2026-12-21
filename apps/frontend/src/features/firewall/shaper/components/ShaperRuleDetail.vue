<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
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

const { t } = useTranslation()
const { editor, removal } = useShaperStore().rules

const form = useModelForm({
  schema: shaperRuleModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.shaperRules,
  idPrefix: 'firewall-shaper-rule',
  textBase: 'firewall.shaper.rules',
})

/** The rule as loaded or last saved: its description, else its sequence. */
const name = computed(() => (form.saved ? form.saved.description || `#${form.saved.sequence}` : ''))

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('firewall.shaper.rules.title_one') : t('firewall.shaper.rules.new')"
  >
    <FormCard>
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <CheckField v-bind="form.check('enabled')" />
      <TextField
        v-bind="form.text('sequence')"
        inputmode="numeric"
      />
      <SelectField v-bind="form.select('interface')" />
      <SelectField
        v-if="form.revealed('interface2')"
        v-bind="form.select('interface2')"
      />
      <SelectField v-bind="form.select('proto')" />
      <TextField
        v-if="form.revealed('iplen')"
        v-bind="form.text('iplen')"
        inputmode="numeric"
      />
      <TagSelectField v-bind="form.tags('source')" />
      <CheckField v-bind="form.check('source_not')" />
      <TextField v-bind="form.text('src_port')" />
      <TagSelectField v-bind="form.tags('destination')" />
      <CheckField v-bind="form.check('destination_not')" />
      <TextField v-bind="form.text('dst_port')" />
      <TagSelectField
        v-if="form.revealed('dscp')"
        v-bind="form.multi('dscp')"
      />
      <SelectField
        v-if="form.revealed('direction')"
        v-bind="form.select('direction')"
      />
      <SelectField v-bind="form.select('target')" />
      <TextField v-bind="form.text('description')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('firewall.shaper.rules.remove.title')"
      :message="t('firewall.shaper.rules.remove.message')"
      :label="t('firewall.shaper.rules.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
