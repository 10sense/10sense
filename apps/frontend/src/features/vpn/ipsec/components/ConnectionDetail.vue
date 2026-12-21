<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { editPath, vpnPaths } from '../../paths'
import { connectionModel } from '../models'
import { useConnectionsStore } from '../stores/connections'
import ConnectionParts from './ConnectionParts.vue'

/**
 * Drawer of an IPsec connection (dialogConnection.xml); adds one without `id`.
 * Its authentication rounds and children are listed below the form once it is
 * saved, as upstream shows them once the connection exists.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const store = useConnectionsStore()
const { editor, removal } = store

const form = useModelForm({
  schema: connectionModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.ipsecConnections,
  // A new connection stays open: its authentication and children come next.
  next: () =>
    !props.id && store.created
      ? editPath(vpnPaths.ipsecConnections, store.created)
      : vpnPaths.ipsecConnections,
  idPrefix: 'ipsec-connection',
  textBase: 'vpn.ipsec_connection',
})

/** The connection as loaded or last saved, by its description. */
const name = computed(() => form.saved?.description ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('vpn.ipsec_connection.title_one') : t('vpn.ipsec_connection.new')"
  >
    <FormCard>
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <TextField v-bind="form.text('description')" />
      <MultiSelectField v-bind="form.multi('proposals')" />
      <SelectField
        v-if="form.revealed('unique')"
        v-bind="form.select('unique')"
      />
      <CheckField
        v-if="form.revealed('aggressive')"
        v-bind="form.check('aggressive')"
      />
      <SelectField v-bind="form.select('version')" />
      <CheckField v-bind="form.check('mobike')" />
      <TagSelectField v-bind="form.tags('local_addrs')" />
      <SelectField
        v-if="form.revealed('local_port')"
        v-bind="form.select('local_port')"
      />
      <TagSelectField v-bind="form.tags('remote_addrs')" />
      <SelectField
        v-if="form.revealed('remote_port')"
        v-bind="form.select('remote_port')"
      />
      <CheckField
        v-if="form.revealed('encap')"
        v-bind="form.check('encap')"
      />
      <TextField
        v-if="form.revealed('reauth_time')"
        v-bind="form.text('reauth_time')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('rekey_time')"
        v-bind="form.text('rekey_time')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('over_time')"
        v-bind="form.text('over_time')"
        inputmode="numeric"
      />
      <TextField
        v-bind="form.text('dpd_delay')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('dpd_timeout')"
        v-bind="form.text('dpd_timeout')"
        inputmode="numeric"
      />
      <MultiSelectField v-bind="form.multi('pools')" />
      <CheckField
        v-if="form.revealed('send_certreq')"
        v-bind="form.check('send_certreq')"
      />
      <SelectField
        v-if="form.revealed('send_cert')"
        v-bind="form.select('send_cert')"
      />
      <TextField
        v-if="form.revealed('keyingtries')"
        v-bind="form.text('keyingtries')"
        inputmode="numeric"
      />
    </FormCard>

    <ConnectionParts
      v-if="id"
      :connection="id"
    />
    <p
      v-else
      class="text-body-small text-medium-emphasis"
    >
      {{ t('vpn.ipsec_connection.parts.save_first') }}
    </p>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('vpn.ipsec_connection.remove.title')"
      :message="t('vpn.ipsec_connection.remove.message')"
      :label="t('vpn.ipsec_connection.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
