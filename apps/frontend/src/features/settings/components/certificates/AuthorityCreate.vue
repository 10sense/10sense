<script setup lang="ts">
import { watch } from 'vue'
import DetailForm from '@/features/app/components/DetailForm.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useRecordDrawer } from '@/features/app/composables/useRecordDrawer'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { settingsPaths } from '../../paths'
import { useAuthoritiesStore } from '../../stores/certificates/authorities'
import AuthorityCreateImport from './AuthorityCreateImport.vue'
import AuthorityCreateInternal from './AuthorityCreateInternal.vue'
import AuthorityCreateOcsp from './AuthorityCreateOcsp.vue'

/**
 * Drawer to add an authority. The method decides which cards follow, each its
 * own component: changing it keeps what was typed in the fields that the
 * methods share, and saving sends the fields of the chosen method only.
 */
const text = useFieldText('settings.certificates.authorities')
const { creator } = useAuthoritiesStore()
const { draft, errors, save } = useRecordDrawer({
  editor: creator,
  id: () => undefined,
  closeTo: settingsPaths.certificatesAuthorities,
})

// A key pasted for an import is dropped from the draft when the method changes to one that
// does not import. (`useFieldErrors` keeps a copy of the draft as last submitted, key
// included, until the next submit or until the drawer closes.)
watch(
  () => draft.value?.action,
  (action) => {
    if (draft.value && action !== 'existing') draft.value.prv_payload = ''
  }
)
</script>

<template>
  <DetailForm
    v-slot="{ detail }"
    :title="$t('settings.certificates.authorities.add')"
    :close-to="settingsPaths.certificatesAuthorities"
    form-id="authority-form"
    :editor="creator"
    @submit="save"
  >
    <template v-if="draft">
      <SettingsCard :title="text.section('authority')">
        <SelectField
          id="authority-action"
          v-model="draft.action"
          :label="text.label('action')"
          :options="detail.options.action"
          :error="errors.action"
        />
        <TextField
          id="authority-descr"
          v-model="draft.descr"
          :label="text.label('descr')"
          :error="errors.descr"
        />
      </SettingsCard>

      <AuthorityCreateInternal
        v-if="draft.action === 'internal'"
        v-model="draft"
        :options="detail.options"
        :errors="errors"
      />
      <AuthorityCreateImport
        v-else-if="draft.action === 'existing'"
        v-model="draft"
        :errors="errors"
      />
      <AuthorityCreateOcsp
        v-else-if="draft.action === 'ocsp'"
        v-model="draft"
        :options="detail.options"
        :errors="errors"
      />
    </template>
  </DetailForm>
</template>
