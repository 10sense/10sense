<script setup lang="ts">
import { watch } from 'vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { settingsPaths } from '../../paths'
import { newAuthorityModel } from '../models'
import { useAuthoritiesStore } from '../stores/authorities'
import AuthorityCreateImport from './AuthorityCreateImport.vue'
import AuthorityCreateInternal from './AuthorityCreateInternal.vue'
import AuthorityCreateOcsp from './AuthorityCreateOcsp.vue'

/**
 * Drawer to add an authority. The method decides which cards follow, each its
 * own component: changing it keeps what was typed in the fields that the
 * methods share, and saving sends the fields of the chosen method only. The
 * firewall checks them as they are edited.
 */
const text = useFieldText('settings.certificates.authorities')
const { creator } = useAuthoritiesStore()
const form = useModelForm({
  schema: newAuthorityModel,
  editor: creator,
  id: () => undefined,
  closeTo: settingsPaths.certificatesAuthorities,
  idPrefix: 'authority',
  textBase: 'settings.certificates.authorities',
  applies: {
    key_type: (draft) => draft.action !== 'existing',
    digest: (draft) => draft.action !== 'existing',
    caref: (draft) => draft.action !== 'existing',
    lifetime: (draft) => draft.action !== 'existing',
    country: (draft) => draft.action !== 'existing',
    state: (draft) => draft.action !== 'existing',
    city: (draft) => draft.action !== 'existing',
    organization: (draft) => draft.action !== 'existing',
    organizationalunit: (draft) => draft.action !== 'existing',
    email: (draft) => draft.action !== 'existing',
    commonname: (draft) => draft.action !== 'existing',
    ocsp_uri: (draft) => draft.action === 'internal',
    crt_payload: (draft) => draft.action === 'existing',
    prv_payload: (draft) => draft.action === 'existing',
  },
})

// A key pasted for an import is dropped from the draft when the method changes to one that
// does not import. (`useFieldErrors` keeps a copy of the draft as last submitted, key
// included, until the next submit or until the drawer closes.)
watch(
  () => form.draft?.action,
  (action) => {
    if (form.draft && action !== 'existing') form.set('prv_payload', '')
  }
)
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="$t('settings.certificates.authorities.add')"
  >
    <FormCard :title="text.section('authority')">
      <SelectField v-bind="form.select('action')" />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <AuthorityCreateInternal
      v-if="form.draft?.action === 'internal'"
      :form="form"
    />
    <AuthorityCreateImport
      v-else-if="form.draft?.action === 'existing'"
      :form="form"
    />
    <AuthorityCreateOcsp
      v-else-if="form.draft?.action === 'ocsp'"
      :form="form"
    />
  </EditorDrawer>
</template>
