<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import ListField from '@/features/app/components/form/ListField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedPanel from '@/features/app/components/form/AdvancedPanel.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { editPath, vpnPaths } from '../../paths'
import { childModel } from '../models'
import { useChildrenStore } from '../stores/children'

/**
 * Drawer of a child SA (dialogChild.xml), in place of its connection's
 * drawer; adds one to `connection` without `id`.
 */
const props = defineProps<{ connection: string; id?: string }>()

const store = useChildrenStore()
// Before the form loads: a new child comes with its connection chosen.
store.connection = props.connection
const { editor, removal } = store

const form = useRecordForm({
  schema: childModel,
  editor,
  id: () => props.id,
  closeTo: editPath(vpnPaths.ipsecConnections, props.connection),
  idPrefix: 'ipsec-child',
  textBase: 'vpn.ipsec_child',
  name: (saved) => saved.description,
  removal,
  defaults: true,
})
</script>

<template>
  <FormDrawer v-bind="form.drawer">
    <SectionCard>
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <TextField v-bind="form.text('description')" />
      <SelectField v-bind="form.select('connection')" />
      <SelectField v-bind="form.select('mode')" />
      <CheckField v-bind="form.check('policies')" />
      <SelectField v-bind="form.select('start_action')" />
      <SelectField v-bind="form.select('dpd_action')" />
      <TextField v-bind="form.text('reqid')" />
      <MultiSelectField v-bind="form.multi('esp_proposals')" />
      <ListField v-bind="form.tags('local_ts')" />
      <ListField v-bind="form.tags('remote_ts')" />
      <AdvancedPanel
        v-bind="form.panel('sha256_96', 'close_action', 'rekey_time', 'replay_window')"
      >
        <CheckField v-bind="form.check('sha256_96')" />
        <SelectField v-bind="form.select('close_action')" />
        <TextField v-bind="form.text('rekey_time')" />
        <TextField v-bind="form.text('replay_window')" />
      </AdvancedPanel>
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </FormDrawer>
</template>
