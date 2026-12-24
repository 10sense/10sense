<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { vpnPaths } from '../../paths'
import { manualSpdModel } from '../models'
import { useManualSpdsStore } from '../stores/manualSpds'

/** Drawer of a manual SPD entry (dialogSPD.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useManualSpdsStore()

const form = useModelForm({
  schema: manualSpdModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.ipsecManualSpds,
  idPrefix: 'ipsec-manual-spd',
  textBase: 'vpn.ipsec_manual_spd',
  dependsOn: { connection_child: ['reqid'] },
})

/** The entry as loaded or last saved, by its description, else its source. */
const name = computed(() => form.saved?.description || form.saved?.source || '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('vpn.ipsec_manual_spd.title_one') : t('vpn.ipsec_manual_spd.new')"
  >
    <FormCard>
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <TextField
        v-bind="form.text('reqid')"
        inputmode="numeric"
      />
      <SelectField v-bind="form.select('connection_child')" />
      <TextField v-bind="form.text('source')" />
      <TextField v-bind="form.text('destination')" />
      <TextField v-bind="form.text('description')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('vpn.ipsec_manual_spd.remove.title')"
      :message="t('vpn.ipsec_manual_spd.remove.message')"
      :label="t('vpn.ipsec_manual_spd.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
