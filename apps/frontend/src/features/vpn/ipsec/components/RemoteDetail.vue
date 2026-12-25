<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { editPath, vpnPaths } from '../../paths'
import { remoteModel } from '../models'
import { useRemotesStore } from '../stores/remotes'
import { eapMethods } from './authMethods'

/**
 * Drawer of a round of the other side's authentication (dialogRemote.xml), in
 * place of its connection's drawer; adds one to `connection` without `id`.
 */
const props = defineProps<{ connection: string; id?: string }>()

const store = useRemotesStore()
// Before the form loads: a new round comes with its connection chosen.
store.connection = props.connection
const { editor, removal } = store

const form = useModelForm({
  schema: remoteModel,
  editor,
  id: () => props.id,
  closeTo: editPath(vpnPaths.ipsecConnections, props.connection),
  idPrefix: 'ipsec-remote',
  textBase: 'vpn.ipsec_remote',
  name: (saved) => saved.description,
  removal,
  // Upstream's remote_auth_<method> classes.
  applies: {
    eap_id: (draft) => eapMethods.includes(draft.auth),
    groups: (draft) => draft.auth === 'eap-radius',
    pubkeys: (draft) => draft.auth === 'pubkey',
  },
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <TextField v-bind="form.text('description')" />
      <SelectField v-bind="form.select('connection')" />
      <TextField v-bind="form.text('round')" />
      <SelectField v-bind="form.select('auth')" />
      <TextField v-bind="form.text('id')" />
      <TextField
        v-if="form.applies('eap_id')"
        v-bind="form.text('eap_id')"
      />
      <MultiSelectField
        v-if="form.applies('groups')"
        v-bind="form.multi('groups')"
      />
      <MultiSelectField v-bind="form.multi('certs')" />
      <MultiSelectField v-bind="form.multi('cacerts')" />
      <MultiSelectField
        v-if="form.applies('pubkeys')"
        v-bind="form.multi('pubkeys')"
      />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
