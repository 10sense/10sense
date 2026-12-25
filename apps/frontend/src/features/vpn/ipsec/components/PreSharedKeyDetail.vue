<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { vpnPaths } from '../../paths'
import { preSharedKeyModel } from '../models'
import { usePreSharedKeysStore } from '../stores/preSharedKeys'

/** Drawer of a pre-shared key (dialogPSK.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = usePreSharedKeysStore()

const form = useModelForm({
  schema: preSharedKeyModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.ipsecPsks,
  idPrefix: 'ipsec-psk',
  textBase: 'vpn.ipsec_psk',
  name: (saved) => saved.ident,
  removal,
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <TextField v-bind="form.text('ident')" />
      <TextField v-bind="form.text('remote_ident')" />
      <TextField v-bind="form.text('Key')" />
      <SelectField v-bind="form.select('keyType')" />
      <TextField v-bind="form.text('description')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
