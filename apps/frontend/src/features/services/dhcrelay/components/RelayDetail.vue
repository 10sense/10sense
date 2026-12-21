<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { relayModel } from '../models'
import { useDhcRelayRelaysStore } from '../stores/relays'

/** Drawer of a relay (dialogRelay.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal, relayName } = useDhcRelayRelaysStore()

const form = useModelForm({
  schema: relayModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.dhcpRelayRelays,
  idPrefix: 'dhcrelay-relay',
  textBase: 'services.dhcp_relay.relays',
})

/** The relay as loaded or last saved, by its interface's name. */
const name = computed(() => (form.saved ? relayName(form.saved) : ''))

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('services.dhcp_relay.relays.title_one') : t('services.dhcp_relay.relays.add')"
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <CheckField v-bind="form.check('enabled')" />
      <SelectField v-bind="form.select('interface')" />
      <SelectField v-bind="form.select('destination')" />
      <CheckField v-bind="form.check('agent_info')" />
      <TextField v-bind="form.text('circuit_id')" />
      <TextField v-bind="form.text('remote_id')" />
      <SelectField v-bind="form.select('carp_depend_on')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.dhcp_relay.relays.remove.title')"
      :message="t('services.dhcp_relay.relays.remove.message')"
      :label="t('services.dhcp_relay.relays.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
