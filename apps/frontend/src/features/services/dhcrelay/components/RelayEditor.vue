<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { servicesPaths } from '../../paths'
import { relayModel } from '../models'
import { useDhcRelayRelaysStore } from '../stores/relays'

/** Drawer of a relay (dialogRelay.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal, relayName } = useDhcRelayRelaysStore()

const form = useRecordForm({
  schema: relayModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.dhcpRelayRelays,
  idPrefix: 'dhcrelay-relay',
  textBase: 'services.dhcp_relay.relays',
  name: relayName,
  removal,
})
</script>

<template>
  <FormDrawer v-bind="form.drawer">
    <SectionCard>
      <RecordHeading
        v-if="form.name"
        :name="form.name"
      />
      <CheckField v-bind="form.check('enabled')" />
      <SelectField v-bind="form.select('interface')" />
      <SelectField v-bind="form.select('destination')" />
      <CheckField v-bind="form.check('agent_info')" />
      <TextField v-bind="form.text('circuit_id')" />
      <TextField v-bind="form.text('remote_id')" />
      <SelectField v-bind="form.select('carp_depend_on')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </FormDrawer>
</template>
