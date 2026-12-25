<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedFields from '@/features/app/components/form/AdvancedFields.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { useDhcpInterfaceOptions } from '../composables/useDhcpInterfaces'
import { rangeModel, type RangeForm } from '../models'
import { rangeName, useDnsmasqRangesStore } from '../stores/ranges'

/** Drawer of a DHCP range (dialogDHCPrange.xml); adds one without `id`. Its
 * description names it, so the card has no heading. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useDnsmasqRangesStore()

/**
 * As upstream's style_dhcpv4/style_dhcpv6: an IPv6 range has a colon in its
 * start address. The router advertisement fields apply once an RA mode is
 * chosen (style_ra).
 */
const v6 = (draft: RangeForm) => draft.start_addr.includes(':')
const v4 = (draft: RangeForm) => !v6(draft)
const advertises = (draft: RangeForm) => v6(draft) && draft.ra_mode.length > 0

const form = useModelForm({
  schema: rangeModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.dnsmasqRanges,
  idPrefix: 'dnsmasq-range',
  textBase: 'services.dnsmasq.ranges',
  name: rangeName,
  removal,
  defaults: true,
  applies: {
    subnet_mask: v4,
    prefix_len: v6,
    ra_mode: v6,
    ra_priority: advertises,
    ra_mtu: advertises,
    ra_interval: advertises,
    ra_router_lifetime: advertises,
  },
})

const interfaces = useDhcpInterfaceOptions(
  () => form.options('interface'),
  () => form.saved?.interface
)
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <TextField v-bind="form.text('description')" />
      <SelectField
        v-bind="form.select('interface')"
        :options="interfaces"
      />
      <SelectField v-bind="form.select('set_tag')" />
      <TextField v-bind="form.text('start_addr')" />
      <TextField v-bind="form.text('end_addr')" />
      <TextField
        v-if="form.applies('subnet_mask')"
        v-bind="form.text('subnet_mask')"
      />
      <SelectField v-bind="form.select('constructor')" />
      <TextField
        v-if="form.applies('prefix_len')"
        v-bind="form.text('prefix_len')"
      />
      <MultiSelectField
        v-if="form.applies('ra_mode')"
        v-bind="form.multi('ra_mode')"
      />
      <SelectField
        v-if="form.applies('ra_priority')"
        v-bind="form.select('ra_priority')"
      />
      <TextField
        v-if="form.applies('ra_mtu')"
        v-bind="form.text('ra_mtu')"
      />
      <TextField
        v-if="form.applies('ra_interval')"
        v-bind="form.text('ra_interval')"
      />
      <TextField
        v-if="form.applies('ra_router_lifetime')"
        v-bind="form.text('ra_router_lifetime')"
      />
      <TextField v-bind="form.text('lease_time')" />
      <TextField v-bind="form.text('domain')" />
      <CheckField v-bind="form.check('nosync')" />
      <AdvancedFields v-bind="form.panel('mode', 'domain_type')">
        <MultiSelectField v-bind="form.multi('mode')" />
        <SelectField v-bind="form.select('domain_type')" />
      </AdvancedFields>
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
