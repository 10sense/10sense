<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedFields from '@/features/app/components/form/AdvancedFields.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { interfacesPaths } from '../../paths'
import { vipModel } from '../models'
import { useVipStore } from '../stores/vip'
import VhidField from './VhidField.vue'

/** Drawer of a virtual IP (dialogVip.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal, unusedVhid } = useVipStore()

const carp = (vip: { mode: string }) => vip.mode === 'carp'
const shared = (vip: { mode: string }) => vip.mode === 'carp' || vip.mode === 'ipalias'

const form = useModelForm({
  schema: vipModel,
  editor,
  id: () => props.id,
  closeTo: interfacesPaths.vipAddresses,
  idPrefix: 'vip',
  textBase: 'interfaces.vips.addresses',
  name: (saved) => saved.network || saved.descr,
  removal,
  defaults: true,
  // As upstream's dialog: the fields of the chosen mode only (`mode_<mode>`).
  applies: {
    peer: carp,
    peer6: carp,
    noexpand: (vip) => vip.mode === 'proxyarp',
    nobind: shared,
    password: carp,
    vhid: shared,
    advbase: carp,
    advskew: carp,
    nosync: shared,
  },
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <RecordHeading
        v-if="form.name"
        :name="form.name"
      />
      <SelectField v-bind="form.select('mode')" />
      <SelectField v-bind="form.select('interface')" />
      <TextField v-bind="form.text('network')" />
      <TextField
        v-if="form.applies('peer')"
        v-bind="form.text('peer')"
      />
      <TextField
        v-if="form.applies('peer6')"
        v-bind="form.text('peer6')"
      />
      <CheckField
        v-if="form.applies('noexpand')"
        v-bind="form.check('noexpand')"
      />
      <CheckField
        v-if="form.applies('nobind')"
        v-bind="form.check('nobind')"
      />
      <TextField
        v-if="form.applies('password')"
        v-bind="form.text('password')"
        type="password"
      />
      <VhidField
        v-if="form.applies('vhid')"
        v-bind="form.text('vhid')"
        :carp="form.draft?.mode === 'carp'"
        :unused="unusedVhid"
      />
      <TextField
        v-if="form.applies('advbase')"
        v-bind="form.text('advbase')"
        inputmode="numeric"
      />
      <CheckField
        v-if="form.applies('nosync')"
        v-bind="form.check('nosync')"
      />
      <TextField v-bind="form.text('descr')" />
      <AdvancedFields v-bind="form.panel('gateway', 'advskew')">
        <TextField v-bind="form.text('gateway')" />
        <TextField
          v-if="form.applies('advskew')"
          v-bind="form.text('advskew')"
          inputmode="numeric"
        />
      </AdvancedFields>
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
