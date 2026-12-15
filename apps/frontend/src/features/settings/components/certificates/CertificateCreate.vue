<script setup lang="ts">
import { watch } from 'vue'
import DetailForm from '@/features/app/components/DetailForm.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useRecordDrawer } from '@/features/app/composables/useRecordDrawer'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { settingsPaths } from '../../paths'
import { useCertificatesStore } from '../../stores/certificates/certificates'
import CertificateCreateExternal from './CertificateCreateExternal.vue'
import CertificateCreateImport from './CertificateCreateImport.vue'
import CertificateCreateInternal from './CertificateCreateInternal.vue'
import CertificateCreateSignCsr from './CertificateCreateSignCsr.vue'

/**
 * Drawer to add a certificate. The method decides which cards follow, each its
 * own component: changing it keeps what was typed in the fields that the
 * methods share, and saving sends the fields of the chosen method only.
 */
const text = useFieldText('settings.certificates.certificates')
const { creator } = useCertificatesStore()
const { draft, errors, save } = useRecordDrawer({
  editor: creator,
  id: () => undefined,
  closeTo: settingsPaths.certificatesCertificates,
})

// A key pasted for an import is dropped from the draft when the method changes to one that
// does not import. (`useFieldErrors` keeps a copy of the draft as last submitted, key
// included, until the next submit or until the drawer closes.)
/** The issuer that signing a request chose for the user, until they pick one themselves. */
let chosenForUser: string | null = null

watch(
  () => draft.value?.action,
  (action, previous) => {
    if (!draft.value) return
    if (action !== 'import') draft.value.prv_payload = ''
    // Signing a request needs an issuer: "self-signed" is not one.
    if (action === 'sign_csr' && draft.value.caref === '') {
      const first = creator.detail?.options.caref.find(({ value }) => value !== '')
      if (first) {
        draft.value.caref = first.value
        chosenForUser = first.value
      }
    } else if (previous === 'sign_csr' && draft.value.caref === chosenForUser) {
      // Back to the default, not to an issuer that nobody chose.
      draft.value.caref = ''
    }
    if (action !== 'sign_csr') chosenForUser = null
  }
)
</script>

<template>
  <DetailForm
    v-slot="{ detail }"
    :title="$t('settings.certificates.certificates.add')"
    :close-to="settingsPaths.certificatesCertificates"
    form-id="certificate-form"
    :editor="creator"
    @submit="save"
  >
    <template v-if="draft">
      <SettingsCard :title="text.section('certificate')">
        <SelectField
          id="certificate-action"
          v-model="draft.action"
          :label="text.label('action')"
          :options="detail.options.action"
          :error="errors.action"
        />
        <TextField
          id="certificate-descr"
          v-model="draft.descr"
          :label="text.label('descr')"
          :error="errors.descr"
        />
      </SettingsCard>

      <CertificateCreateInternal
        v-if="draft.action === 'internal'"
        v-model="draft"
        :options="detail.options"
        :errors="errors"
      />
      <CertificateCreateExternal
        v-else-if="draft.action === 'external'"
        v-model="draft"
        :options="detail.options"
        :errors="errors"
      />
      <CertificateCreateImport
        v-else-if="draft.action === 'import'"
        v-model="draft"
        :errors="errors"
      />
      <CertificateCreateSignCsr
        v-else-if="draft.action === 'sign_csr'"
        v-model="draft"
        :options="detail.options"
        :errors="errors"
      />
    </template>
  </DetailForm>
</template>
