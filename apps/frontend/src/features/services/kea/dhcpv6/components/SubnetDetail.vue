<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedFields from '@/features/app/components/form/AdvancedFields.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormGroup from '@/features/app/components/record/FormGroup.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../../paths'
import { useListeningInterfaceOptions } from '../../composables/useListeningInterfaces'
import { subnetModel, type SubnetForm } from '../models'
import { useKeaDhcpv6SettingsStore } from '../stores/settings'
import { subnetName, useKeaSubnets6Store } from '../stores/subnets'

/** Drawer of a subnet (dialogSubnet6.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useKeaSubnets6Store()

/** While "Auto collect option data" is on, the system supplies these options. */
const typedIn = (draft: SubnetForm) => !draft.option_data_autocollect
/** With a dynamic prefix, the interface supplies the subnet and its pools. */
const staticPrefix = (draft: SubnetForm) => !draft.dynamic_prefix

const form = useModelForm({
  schema: subnetModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.keaDhcpv6Subnets,
  idPrefix: 'kea6-subnet',
  textBase: 'services.kea.dhcpv6.subnets',
  name: subnetName,
  removal,
  defaults: true,
  applies: {
    subnet: staticPrefix,
    pools: staticPrefix,
    'option_data.dns_servers': typedIn,
    'option_data.domain_search': typedIn,
  },
  dependsOn: {
    subnet: ['dynamic_prefix'],
    pools: ['dynamic_prefix'],
    'option_data.dns_servers': ['option_data_autocollect'],
    'option_data.domain_search': ['option_data_autocollect'],
  },
})

const interfaces = useListeningInterfaceOptions(
  useKeaDhcpv6SettingsStore(),
  () => form.options('interface'),
  () => form.saved?.interface
)
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <RecordHeading
        v-if="form.name"
        :name="form.name"
      />
      <TextField v-bind="form.text('description')" />
      <SelectField
        v-bind="form.select('interface')"
        :options="interfaces"
      />
      <!-- OPNsense 26.7.12 refuses to change it: reservations and PD pools depend on it. -->
      <CheckField
        v-bind="form.check('dynamic_prefix')"
        :disabled="!!id"
      />
      <TextField
        v-if="form.applies('subnet')"
        v-bind="form.text('subnet')"
      />
      <TextAreaField
        v-if="form.applies('pools')"
        v-bind="form.text('pools')"
      />
      <TextField v-bind="form.text('valid_lifetime')" />
      <AdvancedFields v-bind="form.panel('subnet_id', 'allocator', 'pd-allocator')">
        <TextField v-bind="form.text('subnet_id')" />
        <SelectField v-bind="form.select('allocator')" />
        <SelectField v-bind="form.select('pd-allocator')" />
      </AdvancedFields>
    </SectionCard>

    <SectionCard :title="t('services.kea.dhcpv6.subnets.sections.dhcp_options_common')">
      <CheckField v-bind="form.check('option_data_autocollect')" />
      <TagSelectField
        v-if="form.applies('option_data.dns_servers')"
        v-bind="form.tags('option_data.dns_servers')"
      />
      <TagSelectField
        v-if="form.applies('option_data.domain_search')"
        v-bind="form.tags('option_data.domain_search')"
      />

      <FormGroup :title="t('services.kea.dhcpv6.subnets.sections.dhcp_options_other')">
        <TagSelectField v-bind="form.tags('option')" />
      </FormGroup>
      <AdvancedFields v-bind="form.panel('option_data.v6_dnr')">
        <TextField v-bind="form.text('option_data.v6_dnr')" />
      </AdvancedFields>
    </SectionCard>

    <SectionCard :title="t('services.kea.dhcpv6.subnets.sections.dynamic_dns')">
      <TextField v-bind="form.text('ddns_forward_zone')" />
      <TextField v-bind="form.text('ddns_qualifying_suffix')" />
      <TextField v-bind="form.text('ddns_dns_server')" />
      <TextField v-bind="form.text('ddns_domain_key_name')" />
      <TextField v-bind="form.text('ddns_domain_key_secret')" />
      <SelectField v-bind="form.select('ddns_domain_key_algorithm')" />
      <AdvancedFields
        v-bind="
          form.panel(
            'ddns_reverse_zone',
            'ddns_dns_port',
            'ddns_override_no_update',
            'ddns_override_client_update',
            'ddns_update_on_renew',
            'ddns_conflict_resolution_mode'
          )
        "
      >
        <TextField v-bind="form.text('ddns_reverse_zone')" />
        <TextField v-bind="form.text('ddns_dns_port')" />
        <CheckField v-bind="form.check('ddns_override_no_update')" />
        <CheckField v-bind="form.check('ddns_override_client_update')" />
        <CheckField v-bind="form.check('ddns_update_on_renew')" />
        <SelectField v-bind="form.select('ddns_conflict_resolution_mode')" />
      </AdvancedFields>
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
