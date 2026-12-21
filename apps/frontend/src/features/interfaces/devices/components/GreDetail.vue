<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { interfacesPaths } from '../../paths'
import { greModel } from '../models'
import { useGreStore } from '../stores/gre'
import LinkAddressField from './LinkAddressField.vue'

/** Drawer of a GRE tunnel (dialogGre.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { list, editor, removal, addresses } = useGreStore()
onMounted(() => void addresses.load())

const form = useModelForm({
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
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('interfaces.tunnels.gre.title_one') : t('interfaces.tunnels.gre.add')"
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <TextField v-bind="form.text('greif')" />
      <LinkAddressField
        v-bind="form.text('local-addr')"
        :addresses="addresses.data"
      />
      <TextField v-bind="form.text('remote-addr')" />
      <TextField v-bind="form.text('tunnel-local-addr')" />
      <TextField v-bind="form.text('tunnel-remote-addr')" />
      <TextField
        v-bind="form.text('tunnel-remote-net')"
        inputmode="numeric"
      />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('interfaces.tunnels.gre.remove.title')"
      :message="t('interfaces.tunnels.gre.remove.message')"
      :label="t('interfaces.tunnels.gre.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
