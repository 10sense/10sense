<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BButton } from 'bootstrap-vue-next'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import RecordForm from '@/features/app/components/record/RecordForm.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import { vpnPaths } from '../../paths'
import { staticKeyModel } from '../models'
import { useStaticKeysStore } from '../stores/staticKeys'

/** Drawer of a static key (dialogStaticKey.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal, key } = useStaticKeysStore()

const form = useRecordForm({
  schema: staticKeyModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.openvpnStaticKeys,
  idPrefix: 'openvpn-static-key',
  textBase: 'vpn.openvpn_static_key',
})

/** The key as loaded or last saved, by its description. */
const name = computed(() => form.saved?.description ?? '')

/** A new key of the chosen mode. */
function generate() {
  void key.run(({ key }) => form.set('key', key), form.draft?.mode ?? '')
}

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <RecordForm
    :form="form"
    :title="id ? t('vpn.openvpn_static_key.title_one') : t('vpn.openvpn_static_key.new')"
  >
    <FormCard>
      <TextField v-bind="form.text('description')" />
      <SelectField v-bind="form.select('mode')" />
      <TextAreaField
        v-bind="form.text('key')"
        :rows="8"
        monospace
      />
      <div class="mb-3">
        <BButton
          variant="outline-secondary"
          :disabled="key.busy"
          @click="generate"
        >
          {{ t('vpn.generate.new_key') }}
        </BButton>
        <ActionError :action="key" />
      </div>
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('vpn.openvpn_static_key.remove.title')"
      :message="t('vpn.openvpn_static_key.remove.message')"
      :label="t('vpn.openvpn_static_key.remove.label')"
      @confirm="remove(id)"
    />
  </RecordForm>
</template>
