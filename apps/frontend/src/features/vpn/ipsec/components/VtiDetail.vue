<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { vpnPaths } from '../../paths'
import { vtiModel } from '../models'
import { useVtisStore } from '../stores/vtis'

/** Drawer of a virtual tunnel interface (dialogVTI.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useVtisStore()

const form = useModelForm({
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
  <EditorDrawer v-bind="form.drawer">
    <FormCard>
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
    </FormCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
