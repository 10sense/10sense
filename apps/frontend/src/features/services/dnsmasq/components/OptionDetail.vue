<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { useDhcpInterfaceOptions } from '../composables/useDhcpInterfaces'
import { optionModel, type OptionForm } from '../models'
import { optionName, useDnsmasqOptionsStore } from '../stores/options'

/** Drawer of a DHCP option (dialogDHCPoption.xml); adds one without `id`. Its
 * description names it, so the card has no heading. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useDnsmasqOptionsStore()

/**
 * A "set" option is sent to clients that match its interface and tags; a
 * "match" option tags the clients that send it (style_set/style_match). The
 * firewall clears the fields of the other type on save.
 */
const sent = (draft: OptionForm) => draft.type !== 'match'
const matched = (draft: OptionForm) => draft.type === 'match'

const form = useModelForm({
  schema: optionModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.dnsmasqOptions,
  idPrefix: 'dnsmasq-option',
  textBase: 'services.dnsmasq.options',
  name: optionName,
  removal,
  applies: { interface: sent, tag: sent, force: sent, set_tag: matched },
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
        v-if="form.applies('interface')"
        v-bind="form.select('interface')"
        :options="interfaces"
      />
      <SelectField v-bind="form.select('type')" />
      <SelectField v-bind="form.select('option')" />
      <SelectField v-bind="form.select('option6')" />
      <TagSelectField
        v-if="form.applies('tag')"
        v-bind="form.tags('tag')"
      />
      <SelectField
        v-if="form.applies('set_tag')"
        v-bind="form.select('set_tag')"
      />
      <TextField v-bind="form.text('value')" />
      <CheckField
        v-if="form.applies('force')"
        v-bind="form.check('force')"
      />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
