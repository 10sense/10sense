<script setup lang="ts">
import { watch } from 'vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { settingsPaths } from '../../paths'
import { newCertificateModel } from '../models'
import { useCertificatesStore } from '../stores/certificates'
import CertificateCreateExternal from './CertificateCreateExternal.vue'
import CertificateCreateImport from './CertificateCreateImport.vue'
import CertificateCreateInternal from './CertificateCreateInternal.vue'
import CertificateCreateSignCsr from './CertificateCreateSignCsr.vue'

/**
 * Drawer to add a certificate. The method decides which cards follow, each its
 * own component: changing it keeps what was typed in the fields that the
 * methods share, and saving sends the fields of the chosen method only. The
 * firewall checks them as they are edited.
 */
const text = useFieldText('settings.certificates.certificates')
const { creator } = useCertificatesStore()

/** What a method uses; a field of none of them is not checked. */
const issued = (action: string) => action === 'internal'
const subject = (action: string) => action === 'internal' || action === 'external'
const names = (action: string) => action !== 'import'
const form = useModelForm({
  schema: newCertificateModel,
  editor: creator,
  id: () => undefined,
  closeTo: settingsPaths.certificatesCertificates,
  idPrefix: 'certificate',
  textBase: 'settings.certificates.certificates',
  applies: {
    cert_type: (draft) => draft.action === 'internal' || draft.action === 'sign_csr',
    private_key_location: (draft) => issued(draft.action),
    key_type: (draft) => draft.action === 'internal' || draft.action === 'external',
    digest: (draft) => draft.action !== 'import',
    caref: (draft) => draft.action === 'internal' || draft.action === 'sign_csr',
    lifetime: (draft) => draft.action === 'internal' || draft.action === 'sign_csr',
    country: (draft) => subject(draft.action),
    state: (draft) => subject(draft.action),
    city: (draft) => subject(draft.action),
    organization: (draft) => subject(draft.action),
    organizationalunit: (draft) => subject(draft.action),
    email: (draft) => subject(draft.action),
    commonname: (draft) => subject(draft.action),
    ocsp_uri: (draft) => issued(draft.action),
    altnames_dns: (draft) => names(draft.action),
    altnames_ip: (draft) => names(draft.action),
    altnames_uri: (draft) => names(draft.action),
    altnames_email: (draft) => names(draft.action),
    crt_payload: (draft) => draft.action === 'import',
    csr_payload: (draft) => draft.action === 'sign_csr',
    prv_payload: (draft) => draft.action === 'import',
  },
})

/** The issuer that signing a request chose for the user, until they pick one themselves. */
let chosenForUser: string | null = null

watch(
  () => form.draft?.action,
  (action, previous) => {
    if (!form.draft) return
    // A key pasted for an import is dropped from the draft when the method changes to one that
    // does not import. (`useFieldErrors` keeps a copy of the draft as last submitted, key
    // included, until the next submit or until the drawer closes.)
    if (action !== 'import') form.set('prv_payload', '')
    // Signing a request needs an issuer: "self-signed" is not one.
    if (action === 'sign_csr' && form.draft.caref === '') {
      const first = form.options('caref').find(({ value }) => value !== '')
      if (first) {
        form.set('caref', first.value)
        chosenForUser = first.value
      }
    } else if (previous === 'sign_csr' && form.draft.caref === chosenForUser) {
      // Back to the default, not to an issuer that nobody chose.
      form.set('caref', '')
    }
    if (action !== 'sign_csr') chosenForUser = null
  }
)
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="$t('settings.certificates.certificates.add')"
  >
    <FormCard :title="text.section('certificate')">
      <SelectField v-bind="form.select('action')" />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <CertificateCreateInternal
      v-if="form.draft?.action === 'internal'"
      :form="form"
    />
    <CertificateCreateExternal
      v-else-if="form.draft?.action === 'external'"
      :form="form"
    />
    <CertificateCreateImport
      v-else-if="form.draft?.action === 'import'"
      :form="form"
    />
    <CertificateCreateSignCsr
      v-else-if="form.draft?.action === 'sign_csr'"
      :form="form"
    />
  </EditorDrawer>
</template>
