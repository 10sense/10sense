<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../../paths'
import { peerModel } from '../models'
import { useKeaPeers4Store } from '../stores/peers'

/** Drawer of a high-availability peer (dialogPeer4.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useKeaPeers4Store()

const form = useModelForm({
  schema: peerModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.keaDhcpv4Peers,
  idPrefix: 'kea4-peer',
  textBase: 'services.kea.dhcpv4.peers',
})

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, form.saved?.name ?? ''))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('services.kea.dhcpv4.peers.title_one') : t('services.kea.dhcpv4.peers.add')"
  >
    <FormCard>
      <TextField v-bind="form.text('name')" />
      <SelectField v-bind="form.select('role')" />
      <TextField v-bind="form.text('url')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.kea.dhcpv4.peers.remove.title')"
      :message="t('services.kea.dhcpv4.peers.remove.message')"
      :label="t('services.kea.dhcpv4.peers.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
