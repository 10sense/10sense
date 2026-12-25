<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import ListField from '@/features/app/components/form/ListField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { vpnPaths } from '../../paths'
import { overrideModel } from '../models'
import { useOverridesStore } from '../stores/overrides'

/** Drawer of a client specific override (dialogCSO.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useOverridesStore()

const form = useRecordForm({
  schema: overrideModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.openvpnOverrides,
  idPrefix: 'openvpn-override',
  textBase: 'vpn.openvpn_override',
  name: (saved) => saved.common_name,
  removal,
})
</script>

<template>
  <FormDrawer v-bind="form.drawer">
    <SectionCard>
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <MultiSelectField v-bind="form.multi('servers')" />
      <TextField v-bind="form.text('description')" />
      <TextField v-bind="form.text('common_name')" />
      <CheckField v-bind="form.check('block')" />
      <CheckField v-bind="form.check('push_reset')" />
    </SectionCard>

    <SectionCard :title="t('vpn.openvpn_override.sections.tunnel_settings')">
      <TextField v-bind="form.text('tunnel_network')" />
      <TextField v-bind="form.text('tunnel_networkv6')" />
      <ListField v-bind="form.tags('local_networks')" />
      <ListField v-bind="form.tags('remote_networks')" />
      <TextField v-bind="form.text('route_gateway')" />
      <MultiSelectField v-bind="form.multi('redirect_gateway')" />
    </SectionCard>

    <SectionCard :title="t('vpn.openvpn_override.sections.client_settings')">
      <CheckField v-bind="form.check('register_dns')" />
      <ListField v-bind="form.tags('dns_domain')" />
      <ListField v-bind="form.tags('dns_domain_search')" />
      <ListField v-bind="form.tags('dns_servers')" />
      <ListField v-bind="form.tags('ntp_servers')" />
      <ListField v-bind="form.tags('wins_servers')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </FormDrawer>
</template>
