<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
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

const { t } = useTranslation()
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

/** The address as loaded or last saved, else its description. */
const name = computed(() => form.saved?.network || form.saved?.descr || '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('interfaces.vips.addresses.title_one') : t('interfaces.vips.addresses.add')"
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
      <SelectField v-bind="form.select('mode')" />
      <SelectField v-bind="form.select('interface')" />
      <TextField v-bind="form.text('network')" />
      <TextField
        v-if="form.revealed('gateway')"
        v-bind="form.text('gateway')"
      />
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
      <TextField
        v-if="form.revealed('advskew')"
        v-bind="form.text('advskew')"
        inputmode="numeric"
      />
      <CheckField
        v-if="form.applies('nosync')"
        v-bind="form.check('nosync')"
      />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('interfaces.vips.addresses.remove.title')"
      :message="t('interfaces.vips.addresses.remove.message')"
      :label="t('interfaces.vips.addresses.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
