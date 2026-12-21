<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import FormGroup from '@/features/app/components/record/FormGroup.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../../paths'
import { useListeningInterfaceOptions } from '../../composables/useListeningInterfaces'
import { subnetModel, type SubnetForm } from '../models'
import { useKeaDhcpv4SettingsStore } from '../stores/settings'
import { useKeaSubnets4Store } from '../stores/subnets'

/** Drawer of a subnet (dialogSubnet4.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useKeaSubnets4Store()

/** While "Auto collect option data" is on, the system supplies these options. */
const typedIn = (draft: SubnetForm) => !draft.option_data_autocollect

const form = useModelForm({
  schema: subnetModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.keaDhcpv4Subnets,
  idPrefix: 'kea4-subnet',
  textBase: 'services.kea.dhcpv4.subnets',
  applies: {
    'option_data.routers': typedIn,
    'option_data.domain_name_servers': typedIn,
    'option_data.domain_name': typedIn,
    'option_data.ntp_servers': typedIn,
  },
})

const interfaces = useListeningInterfaceOptions(
  useKeaDhcpv4SettingsStore(),
  () => form.options('interface'),
  () => form.saved?.interface
)

/** Its fields are all advanced: the group shows with one of them. */
const sharedNetworks = () =>
  form.revealed('interface') ||
  form.revealed('match_code') ||
  form.revealed('match_encoding') ||
  form.revealed('match_data')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, form.saved?.subnet ?? ''))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('services.kea.dhcpv4.subnets.title_one') : t('services.kea.dhcpv4.subnets.add')"
  >
    <FormCard>
      <RecordHeading
        v-if="id && form.saved?.subnet"
        :name="form.saved.subnet"
      />
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <TextField v-bind="form.text('description')" />
      <TextField
        v-if="form.revealed('subnet_id')"
        v-bind="form.text('subnet_id')"
        inputmode="numeric"
      />
      <TextField v-bind="form.text('subnet')" />
      <SelectField
        v-if="form.revealed('allocator')"
        v-bind="form.select('allocator')"
      />
      <TextAreaField v-bind="form.text('pools')" />
      <TextField
        v-bind="form.text('valid_lifetime')"
        inputmode="numeric"
      />
      <CheckField v-bind="form.check('match-client-id')" />
      <CheckField v-bind="form.check('ping_check')" />

      <FormGroup
        v-if="sharedNetworks()"
        :title="t('services.kea.dhcpv4.subnets.sections.shared_networks')"
      >
        <SelectField
          v-if="form.revealed('interface')"
          v-bind="form.select('interface')"
          :options="interfaces"
        />
        <SelectField
          v-if="form.revealed('match_code')"
          v-bind="form.select('match_code')"
        />
        <SelectField
          v-if="form.revealed('match_encoding')"
          v-bind="form.select('match_encoding')"
        />
        <TextField
          v-if="form.revealed('match_data')"
          v-bind="form.text('match_data')"
        />
      </FormGroup>
    </FormCard>

    <FormCard :title="t('services.kea.dhcpv4.subnets.sections.dhcp_options_common')">
      <CheckField v-bind="form.check('option_data_autocollect')" />
      <TagSelectField
        v-if="form.applies('option_data.routers')"
        v-bind="form.tags('option_data.routers')"
      />
      <TagSelectField
        v-if="form.applies('option_data.domain_name_servers')"
        v-bind="form.tags('option_data.domain_name_servers')"
      />
      <TextField
        v-if="form.applies('option_data.domain_name')"
        v-bind="form.text('option_data.domain_name')"
      />
      <TagSelectField
        v-if="form.applies('option_data.ntp_servers')"
        v-bind="form.tags('option_data.ntp_servers')"
      />

      <FormGroup :title="t('services.kea.dhcpv4.subnets.sections.dhcp_options_other')">
        <TextField v-bind="form.text('option_data.static_routes')" />
        <TextField v-bind="form.text('option_data.classless_static_route')" />
        <TagSelectField v-bind="form.tags('option_data.domain_search')" />
        <TagSelectField v-bind="form.tags('option_data.time_servers')" />
        <TextField v-bind="form.text('option_data.tftp_server_name')" />
        <TextField v-bind="form.text('option_data.boot_file_name')" />
        <TextField
          v-if="form.revealed('option_data.v6_only_preferred')"
          v-bind="form.text('option_data.v6_only_preferred')"
          inputmode="numeric"
        />
        <TextField
          v-if="form.revealed('option_data.v4_dnr')"
          v-bind="form.text('option_data.v4_dnr')"
        />
        <TagSelectField v-bind="form.tags('option')" />
      </FormGroup>
    </FormCard>

    <FormCard :title="t('services.kea.dhcpv4.subnets.sections.boot_settings')">
      <TextField v-bind="form.text('next_server')" />
      <TextField
        v-if="form.applies('server_hostname')"
        v-bind="form.text('server_hostname')"
      />
      <TextField
        v-if="form.applies('boot_file_name')"
        v-bind="form.text('boot_file_name')"
      />
    </FormCard>

    <FormCard :title="t('services.kea.dhcpv4.subnets.sections.dynamic_dns')">
      <TextField v-bind="form.text('ddns_forward_zone')" />
      <TextField
        v-if="form.revealed('ddns_reverse_zone')"
        v-bind="form.text('ddns_reverse_zone')"
      />
      <TextField v-bind="form.text('ddns_qualifying_suffix')" />
      <TextField v-bind="form.text('ddns_dns_server')" />
      <TextField
        v-if="form.revealed('ddns_dns_port')"
        v-bind="form.text('ddns_dns_port')"
        inputmode="numeric"
      />
      <TextField v-bind="form.text('ddns_domain_key_name')" />
      <TextField v-bind="form.text('ddns_domain_key_secret')" />
      <SelectField v-bind="form.select('ddns_domain_key_algorithm')" />
      <CheckField
        v-if="form.revealed('ddns_override_no_update')"
        v-bind="form.check('ddns_override_no_update')"
      />
      <CheckField
        v-if="form.revealed('ddns_override_client_update')"
        v-bind="form.check('ddns_override_client_update')"
      />
      <CheckField
        v-if="form.revealed('ddns_update_on_renew')"
        v-bind="form.check('ddns_update_on_renew')"
      />
      <SelectField
        v-if="form.revealed('ddns_conflict_resolution_mode')"
        v-bind="form.select('ddns_conflict_resolution_mode')"
      />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.kea.dhcpv4.subnets.remove.title')"
      :message="t('services.kea.dhcpv4.subnets.remove.message')"
      :label="t('services.kea.dhcpv4.subnets.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
