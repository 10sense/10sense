<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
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

const { t } = useTranslation()
const { editor, removal } = useVtisStore()

const form = useModelForm({
  schema: vtiModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.ipsecVtis,
  idPrefix: 'ipsec-vti',
  textBase: 'vpn.ipsec_vti',
  dependsOn: {
    local: ['remote'],
    tunnel_local: ['tunnel_remote'],
    tunnel_local2: ['tunnel_remote2'],
  },
})

/** The interface as loaded or last saved, by its name (the model's description). */
const name = computed(() => form.saved?.description ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('vpn.ipsec_vti.title_one') : t('vpn.ipsec_vti.new')"
  >
    <FormCard>
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <TextField v-bind="form.text('description')" />
      <TextField
        v-bind="form.text('reqid')"
        inputmode="numeric"
      />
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
      :id="form.id('danger')"
      :action="removal"
      :title="t('vpn.ipsec_vti.remove.title')"
      :message="t('vpn.ipsec_vti.remove.message')"
      :label="t('vpn.ipsec_vti.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
