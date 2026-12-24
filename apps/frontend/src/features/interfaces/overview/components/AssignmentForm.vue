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
import { assignmentApplies } from '../assignmentForm'
import { assignmentModel } from '../models'
import { interfacesPaths } from '../../paths'
import { useInterfacesAssignmentStore } from '../stores/assignment'

/**
 * The form of an interface's assignment and configuration (dialogAssignment.xml),
 * under the form's headers; without `id`, assigns the store's `device`.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal, assignmentName } = useInterfacesAssignmentStore()

const form = useModelForm({
  schema: assignmentModel,
  editor,
  id: () => props.id,
  closeTo: interfacesPaths.interfaces,
  idPrefix: 'interface-assignment',
  textBase: 'interfaces.assignment',
  applies: assignmentApplies,
})

/** The interface as loaded or last saved, by its description, else its device. */
const name = computed(() => (form.saved ? assignmentName(form.saved) : ''))

/**
 * The device, which is required: never the one without a name that the firewall
 * lists for an empty `<ppp/>` in its configuration.
 */
const device = computed(() => {
  const binding = form.select('if')
  return { ...binding, options: binding.options.filter(({ value }) => value !== '') }
})

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('interfaces.assignment.title_one') : t('interfaces.assignment.add')"
  >
    <FormCard>
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <CheckField v-bind="form.check('enable')" />
      <CheckField v-bind="form.check('lock')" />
      <TextField v-bind="form.text('descr')" />

      <FormGroup :title="t('interfaces.assignment.sections.device')">
        <SelectField v-bind="device" />
        <CheckField
          v-if="form.revealed('promisc')"
          v-bind="form.check('promisc')"
        />
        <TextField
          v-if="form.revealed('spoofmac')"
          v-bind="form.text('spoofmac')"
        />
        <TextField
          v-bind="form.text('mtu')"
          inputmode="numeric"
        />
        <TextField
          v-bind="form.text('mss')"
          inputmode="numeric"
        />
      </FormGroup>

      <FormGroup :title="t('interfaces.assignment.sections.hardware')">
        <SelectField v-bind="form.select('media')" />
        <CheckField v-bind="form.check('hw_settings_overwrite')" />
        <CheckField
          v-if="form.applies('disablechecksumoffloading')"
          v-bind="form.check('disablechecksumoffloading')"
        />
        <CheckField
          v-if="form.applies('disablesegmentationoffloading')"
          v-bind="form.check('disablesegmentationoffloading')"
        />
        <CheckField
          v-if="form.applies('disablelargereceiveoffloading')"
          v-bind="form.check('disablelargereceiveoffloading')"
        />
        <SelectField
          v-if="form.applies('disablevlanhwfilter')"
          v-bind="form.select('disablevlanhwfilter')"
        />
      </FormGroup>

      <FormGroup :title="t('interfaces.assignment.sections.generic')">
        <CheckField v-bind="form.check('blockpriv')" />
        <CheckField v-bind="form.check('blockbogons')" />
      </FormGroup>

      <FormGroup :title="t('interfaces.assignment.sections.ipv4')">
        <SelectField v-bind="form.select('type4')" />
        <TextField
          v-if="form.applies('ipaddr')"
          v-bind="form.text('ipaddr')"
        />
        <TextField
          v-if="form.applies('alias-address')"
          v-bind="form.text('alias-address')"
        />
        <TextField
          v-if="form.applies('alias-subnet')"
          v-bind="form.text('alias-subnet')"
          inputmode="numeric"
        />
        <TagSelectField
          v-if="form.applies('dhcprejectfrom')"
          v-bind="form.tags('dhcprejectfrom')"
        />
        <TextField
          v-if="form.applies('dhcphostname')"
          v-bind="form.text('dhcphostname')"
        />
        <CheckField
          v-if="form.revealed('dhcphonourmtu')"
          v-bind="form.check('dhcphonourmtu')"
        />
        <SelectField
          v-if="form.applies('dhcpvlanprio')"
          v-bind="form.select('dhcpvlanprio')"
        />
        <TextAreaField
          v-if="form.revealed('dhcp_send_options')"
          v-bind="form.text('dhcp_send_options')"
        />
        <TextAreaField
          v-if="form.revealed('dhcp_request_options')"
          v-bind="form.text('dhcp_request_options')"
        />
      </FormGroup>

      <FormGroup :title="t('interfaces.assignment.sections.ipv6')">
        <SelectField v-bind="form.select('type6')" />
        <TextField
          v-if="form.applies('ipaddrv6')"
          v-bind="form.text('ipaddrv6')"
        />
        <SelectField
          v-if="form.applies('dhcp6vlanprio')"
          v-bind="form.select('dhcp6vlanprio')"
        />
        <SelectField
          v-if="form.applies('dhcp6-ia-pd-len')"
          v-bind="form.select('dhcp6-ia-pd-len')"
        />
        <CheckField
          v-if="form.applies('dhcp6prefixonly')"
          v-bind="form.check('dhcp6prefixonly')"
        />
        <CheckField
          v-if="form.revealed('dhcp6-information-only')"
          v-bind="form.check('dhcp6-information-only')"
        />
        <CheckField
          v-if="form.applies('dhcp6_request_dns')"
          v-bind="form.check('dhcp6_request_dns')"
        />
        <CheckField
          v-if="form.applies('dhcp6-ia-pd-send-hint')"
          v-bind="form.check('dhcp6-ia-pd-send-hint')"
        />
        <CheckField
          v-if="form.applies('dhcp6_rapid_commit')"
          v-bind="form.check('dhcp6_rapid_commit')"
        />
        <TextField
          v-if="form.applies('dhcp6-prefix-id')"
          v-bind="form.text('dhcp6-prefix-id')"
        />
        <TextField
          v-if="form.applies('dhcp6_ifid')"
          v-bind="form.text('dhcp6_ifid')"
        />
        <TextField
          v-if="form.applies('dhcp6_assoc_pd')"
          v-bind="form.text('dhcp6_assoc_pd')"
          inputmode="numeric"
        />
        <TextAreaField
          v-if="form.revealed('dhcp6_send_options')"
          v-bind="form.text('dhcp6_send_options')"
        />
        <TextAreaField
          v-if="form.revealed('dhcp6_request_options')"
          v-bind="form.text('dhcp6_request_options')"
        />
        <TextField
          v-if="form.applies('prefix-6rd')"
          v-bind="form.text('prefix-6rd')"
        />
        <TextField
          v-if="form.applies('gateway-6rd')"
          v-bind="form.text('gateway-6rd')"
        />
        <TextField
          v-if="form.applies('prefix-6rd-v4plen')"
          v-bind="form.text('prefix-6rd-v4plen')"
          inputmode="numeric"
        />
        <TextField
          v-if="form.applies('prefix-6rd-v4addr')"
          v-bind="form.text('prefix-6rd-v4addr')"
        />
        <SelectField
          v-if="form.applies('track6-interface')"
          v-bind="form.select('track6-interface')"
        />
        <TextField
          v-if="form.applies('track6-prefix-id')"
          v-bind="form.text('track6-prefix-id')"
        />
        <TextField
          v-if="form.applies('track6_prefix_range')"
          v-bind="form.text('track6_prefix_range')"
          inputmode="numeric"
        />
        <TextField
          v-if="form.applies('track6_ifid')"
          v-bind="form.text('track6_ifid')"
        />
        <TextField
          v-if="form.applies('track6_assoc_pd')"
          v-bind="form.text('track6_assoc_pd')"
          inputmode="numeric"
        />
        <CheckField
          v-if="form.applies('dhcpd6track6allowoverride')"
          v-bind="form.check('dhcpd6track6allowoverride')"
        />
      </FormGroup>

      <FormGroup :title="t('interfaces.assignment.sections.gateway')">
        <CheckField v-bind="form.check('gateway_interface')" />
        <SelectField
          v-if="form.applies('gateway')"
          v-bind="form.select('gateway')"
        />
        <SelectField
          v-if="form.applies('gatewayv6')"
          v-bind="form.select('gatewayv6')"
        />
      </FormGroup>
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('interfaces.assignment.remove.title')"
      :message="t('interfaces.assignment.remove.message')"
      :label="t('interfaces.assignment.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
