<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { vpnPaths } from '../../paths'
import { vtiModel } from '../models'
import { useVtisStore } from '../stores/vtis'

/** Drawer of a virtual tunnel interface (dialogVTI.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useVtisStore()

const form = useRecordForm({
  schema: vtiModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.ipsecVtis,
  idPrefix: 'ipsec-vti',
  textBase: 'vpn.ipsec_vti',
  name: (saved) => saved.description,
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
      <TextField v-bind="form.text('description')" />
      <TextField v-bind="form.text('reqid')" />
      <TextField v-bind="form.text('local')" />
      <TextField v-bind="form.text('remote')" />
      <TextField v-bind="form.text('tunnel_local')" />
      <TextField v-bind="form.text('tunnel_remote')" />
      <TextField v-bind="form.text('tunnel_local2')" />
      <TextField v-bind="form.text('tunnel_remote2')" />
      <CheckField v-bind="form.check('skip_fw')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </FormDrawer>
</template>
