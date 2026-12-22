<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/form/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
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

/** The subnet as loaded or last saved, by its prefix, else its description. */
const name = computed(() => (form.saved ? subnetName(form.saved) : ''))

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('services.kea.dhcpv6.subnets.title_one') : t('services.kea.dhcpv6.subnets.add')"
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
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
      <SelectField
        v-if="form.revealed('allocator')"
        v-bind="form.select('allocator')"
      />
      <SelectField
        v-if="form.revealed('pd-allocator')"
        v-bind="form.select('pd-allocator')"
      />
      <TextAreaField
        v-if="form.applies('pools')"
        v-bind="form.text('pools')"
      />
      <TextField
        v-bind="form.text('valid_lifetime')"
        inputmode="numeric"
      />
    </FormCard>

    <FormCard :title="t('services.kea.dhcpv6.subnets.sections.dhcp_options_common')">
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
        <TextField
          v-if="form.revealed('option_data.v6_dnr')"
          v-bind="form.text('option_data.v6_dnr')"
        />
        <TagSelectField v-bind="form.tags('option')" />
      </FormGroup>
    </FormCard>

    <FormCard :title="t('services.kea.dhcpv6.subnets.sections.dynamic_dns')">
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
      :title="t('services.kea.dhcpv6.subnets.remove.title')"
      :message="t('services.kea.dhcpv6.subnets.remove.message')"
      :label="t('services.kea.dhcpv6.subnets.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
