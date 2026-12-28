<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import TextField from '@/features/app/components/form/TextField.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { interfacesPaths } from '../../paths'
import { greModel } from '../models'
import { useGreStore } from '../stores/gre'
import LinkAddressField from './LinkAddressField.vue'

/** Drawer of a GRE tunnel (dialogGre.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { list, editor, removal, addresses } = useGreStore()
onMounted(() => void addresses.load())

const form = useRecordForm({
  schema: greModel,
  editor,
  id: () => props.id,
  closeTo: interfacesPaths.gre,
  idPrefix: 'tunnel-gre',
  textBase: 'interfaces.tunnels.gre',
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
  <FormDrawer v-bind="form.drawer">
    <SectionCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <TextField v-bind="form.text('greif')" />
      <LoadErrorNotice
        v-if="addresses.error"
        :error="addresses.error"
      />
      <LinkAddressField
        v-else
        v-bind="form.text('local-addr')"
        :addresses="addresses.data"
      />
      <TextField v-bind="form.text('remote-addr')" />
      <TextField v-bind="form.text('tunnel-local-addr')" />
      <TextField v-bind="form.text('tunnel-remote-addr')" />
      <TextField v-bind="form.text('tunnel-remote-net')" />
      <TextField v-bind="form.text('descr')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('interfaces.tunnels.gre.remove.title')"
      :message="t('interfaces.tunnels.gre.remove.message')"
      :label="t('interfaces.tunnels.gre.remove.label')"
      @confirm="remove(id)"
    />
  </FormDrawer>
</template>
