<script setup lang="ts">
import { computed, ref, watch } from 'vue'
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
import { keyPairModel } from '../models'
import { useKeyPairsStore } from '../stores/keyPairs'

/** Drawer of a key pair (dialogKeyPair.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal, keyPair } = useKeyPairsStore()

const form = useRecordForm({
  schema: keyPairModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.ipsecKeyPairs,
  idPrefix: 'ipsec-key-pair',
  textBase: 'vpn.ipsec_key_pair',
})

/** The key pair as loaded or last saved, by its name. */
const name = computed(() => form.saved?.name ?? '')

const keyType = computed(() => form.draft?.keyType ?? 'rsa')

// Upstream's key size picker (key_pairs.volt): RSA lengths or NIST curves,
// 2048 and P-384 at first. The sizes are not part of the record.
const keySizes = computed(() =>
  keyType.value === 'ecdsa'
    ? ['256', '384', '521'].map((value) => ({ value, label: `NIST P-${value}` }))
    : ['1024', '2048', '3072', '4096', '8192'].map((value) => ({ value, label: value }))
)
const keySize = ref('2048')
watch(
  keyType,
  (type) => {
    keySize.value = type === 'ecdsa' ? '384' : '2048'
  },
  { immediate: true }
)

function generate() {
  void keyPair.run(
    ({ pubkey, privkey }) => {
      form.set('publicKey', pubkey)
      form.set('privateKey', privkey)
    },
    keyType.value,
    keySize.value
  )
}

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <RecordForm
    :form="form"
    :title="id ? t('vpn.ipsec_key_pair.title_one') : t('vpn.ipsec_key_pair.new')"
  >
    <FormCard>
      <TextField v-bind="form.text('name')" />
      <SelectField v-bind="form.select('keyType')" />
      <SelectField
        :id="form.id('key-size')"
        v-model="keySize"
        :label="t('vpn.generate.key_size')"
        :options="keySizes"
      />
      <div class="mb-3">
        <BButton
          variant="outline-secondary"
          :disabled="keyPair.busy"
          @click="generate"
        >
          {{ t('vpn.generate.new_keypair') }}
        </BButton>
        <ActionError :action="keyPair" />
      </div>
      <TextAreaField
        v-bind="form.text('publicKey')"
        :rows="6"
        monospace
      />
      <TextAreaField
        v-bind="form.text('privateKey')"
        :rows="6"
        monospace
      />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('vpn.ipsec_key_pair.remove.title')"
      :message="t('vpn.ipsec_key_pair.remove.message')"
      :label="t('vpn.ipsec_key_pair.remove.label')"
      @confirm="remove(id)"
    />
  </RecordForm>
</template>
