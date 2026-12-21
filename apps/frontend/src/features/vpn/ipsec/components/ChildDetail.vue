<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { editPath, vpnPaths } from '../../paths'
import { childModel } from '../models'
import { useChildrenStore } from '../stores/children'

/**
 * Drawer of a child SA (dialogChild.xml), over its connection's drawer; adds
 * one to `connection` without `id`.
 */
const props = defineProps<{ connection: string; id?: string }>()

const { t } = useTranslation()
const store = useChildrenStore()
// Before the form loads: a new child comes with its connection chosen.
store.connection = props.connection
const { editor, removal } = store

const form = useModelForm({
  schema: childModel,
  editor,
  id: () => props.id,
  closeTo: editPath(vpnPaths.ipsecConnections, props.connection),
  idPrefix: 'ipsec-child',
  textBase: 'vpn.ipsec_child',
})

/** The child as loaded or last saved, by its description. */
const name = computed(() => form.saved?.description ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('vpn.ipsec_child.title_one') : t('vpn.ipsec_child.new')"
  >
    <FormCard>
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <TextField v-bind="form.text('description')" />
      <SelectField v-bind="form.select('connection')" />
      <CheckField
        v-if="form.revealed('sha256_96')"
        v-bind="form.check('sha256_96')"
      />
      <SelectField v-bind="form.select('mode')" />
      <CheckField v-bind="form.check('policies')" />
      <SelectField v-bind="form.select('start_action')" />
      <SelectField
        v-if="form.revealed('close_action')"
        v-bind="form.select('close_action')"
      />
      <SelectField v-bind="form.select('dpd_action')" />
      <TextField
        v-bind="form.text('reqid')"
        inputmode="numeric"
      />
      <MultiSelectField v-bind="form.multi('esp_proposals')" />
      <TagSelectField v-bind="form.tags('local_ts')" />
      <TagSelectField v-bind="form.tags('remote_ts')" />
      <TextField
        v-if="form.revealed('rekey_time')"
        v-bind="form.text('rekey_time')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('replay_window')"
        v-bind="form.text('replay_window')"
        inputmode="numeric"
      />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('vpn.ipsec_child.remove.title')"
      :message="t('vpn.ipsec_child.remove.message')"
      :label="t('vpn.ipsec_child.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
