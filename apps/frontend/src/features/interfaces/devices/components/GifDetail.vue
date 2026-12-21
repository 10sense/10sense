<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { interfacesPaths } from '../../paths'
import { gifModel } from '../models'
import { useGifStore } from '../stores/gif'
import LinkAddressField from './LinkAddressField.vue'

/** Drawer of a GIF tunnel (dialogGif.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { list, editor, removal, addresses } = useGifStore()
onMounted(() => void addresses.load())

const form = useModelForm({
  schema: gifModel,
  editor,
  id: () => props.id,
  closeTo: interfacesPaths.gif,
  idPrefix: 'tunnel-gif',
  textBase: 'interfaces.tunnels.gif',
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
    :title="id ? t('interfaces.tunnels.gif.title_one') : t('interfaces.tunnels.gif.add')"
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <TextField v-bind="form.text('gifif')" />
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
      <CheckField v-bind="form.check('link2')" />
      <CheckField v-bind="form.check('noclamp')" />
      <CheckField v-bind="form.check('link1')" />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('interfaces.tunnels.gif.remove.title')"
      :message="t('interfaces.tunnels.gif.remove.message')"
      :label="t('interfaces.tunnels.gif.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
