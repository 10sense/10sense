<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { interfacesPaths } from '../../paths'
import { laggModel } from '../models'
import { useLaggStore } from '../stores/lagg'

/** Drawer of a LAGG device (dialogLagg.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { list, editor, removal } = useLaggStore()

const form = useModelForm({
  schema: laggModel,
  editor,
  id: () => props.id,
  closeTo: interfacesPaths.lagg,
  idPrefix: 'device-lagg',
  textBase: 'interfaces.devices.lagg',
  // As upstream's dialog: the fields of the chosen protocol only (`proto_<protocol>`).
  applies: {
    primary_member: (lagg) => lagg.proto === 'failover',
    lacp_fast_timeout: (lagg) => lagg.proto === 'lacp',
    use_flowid: (lagg) => ['lacp', 'loadbalance'].includes(lagg.proto),
    lagghash: (lagg) => ['lacp', 'loadbalance'].includes(lagg.proto),
    lacp_strict: (lagg) => lagg.proto === 'lacp',
  },
})

/** The device as the list names it, else its description; upstream assigns it on save. */
const name = computed(
  () => list.rows.find((row) => row.id === props.id)?.device ?? form.saved?.descr ?? ''
)

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('interfaces.devices.lagg.title_one') : t('interfaces.devices.lagg.add')"
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <TextField v-bind="form.text('laggif')" />
      <MultiSelectField v-bind="form.multi('members')" />
      <SelectField v-bind="form.select('proto')" />
      <SelectField
        v-if="form.applies('primary_member')"
        v-bind="form.select('primary_member')"
      />
      <CheckField
        v-if="form.applies('lacp_fast_timeout')"
        v-bind="form.check('lacp_fast_timeout')"
      />
      <SelectField
        v-if="form.applies('use_flowid')"
        v-bind="form.select('use_flowid')"
      />
      <MultiSelectField
        v-if="form.applies('lagghash')"
        v-bind="form.multi('lagghash')"
      />
      <SelectField
        v-if="form.applies('lacp_strict')"
        v-bind="form.select('lacp_strict')"
      />
      <TextField
        v-bind="form.text('mtu')"
        inputmode="numeric"
      />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('interfaces.devices.lagg.remove.title')"
      :message="t('interfaces.devices.lagg.remove.message')"
      :label="t('interfaces.devices.lagg.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
