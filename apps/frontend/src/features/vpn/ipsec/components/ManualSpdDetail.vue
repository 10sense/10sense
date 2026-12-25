<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { vpnPaths } from '../../paths'
import { manualSpdModel } from '../models'
import { useManualSpdsStore } from '../stores/manualSpds'

/** Drawer of a manual SPD entry (dialogSPD.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useManualSpdsStore()

const form = useRecordForm({
  schema: manualSpdModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.ipsecManualSpds,
  idPrefix: 'ipsec-manual-spd',
  textBase: 'vpn.ipsec_manual_spd',
  name: (saved) => saved.description || saved.source,
  removal,
})
</script>

<template>
  <FormDrawer v-bind="form.drawer">
    <SectionCard>
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <TextField v-bind="form.text('reqid')" />
      <SelectField v-bind="form.select('connection_child')" />
      <TextField v-bind="form.text('source')" />
      <TextField v-bind="form.text('destination')" />
      <TextField v-bind="form.text('description')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </FormDrawer>
</template>
