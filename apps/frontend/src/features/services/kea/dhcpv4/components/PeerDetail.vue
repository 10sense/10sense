<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../../paths'
import { peerModel } from '../models'
import { useKeaPeers4Store } from '../stores/peers'

/** Drawer of a high-availability peer (dialogPeer4.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useKeaPeers4Store()

const form = useModelForm({
  schema: peerModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.keaDhcpv4Peers,
  idPrefix: 'kea4-peer',
  textBase: 'services.kea.dhcpv4.peers',
  name: (saved) => saved.name,
  removal,
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <TextField v-bind="form.text('name')" />
      <SelectField v-bind="form.select('role')" />
      <TextField v-bind="form.text('url')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
