<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { vpnPaths } from '../../paths'
import { preSharedKeyModel } from '../models'
import { usePreSharedKeysStore } from '../stores/preSharedKeys'

/** Drawer of a pre-shared key (dialogPSK.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = usePreSharedKeysStore()

const form = useModelForm({
  schema: preSharedKeyModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.ipsecPsks,
  idPrefix: 'ipsec-psk',
  textBase: 'vpn.ipsec_psk',
  dependsOn: { ident: ['remote_ident'] },
})

/** The key as loaded or last saved, by its local identifier. */
const name = computed(() => form.saved?.ident ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('vpn.ipsec_psk.title_one') : t('vpn.ipsec_psk.new')"
  >
    <FormCard>
      <TextField v-bind="form.text('ident')" />
      <TextField v-bind="form.text('remote_ident')" />
      <TextField v-bind="form.text('Key')" />
      <SelectField v-bind="form.select('keyType')" />
      <TextField v-bind="form.text('description')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('vpn.ipsec_psk.remove.title')"
      :message="t('vpn.ipsec_psk.remove.message')"
      :label="t('vpn.ipsec_psk.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
