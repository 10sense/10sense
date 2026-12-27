<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { interfacesPaths } from '../../paths'
import { gifModel } from '../models'
import { useGifStore } from '../stores/gif'
import LinkAddressField from './LinkAddressField.vue'

/** Drawer of a GIF tunnel (dialogGif.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { list, editor, removal, addresses } = useGifStore()
onMounted(() => void addresses.load())

const form = useRecordForm({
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
  <FormDrawer v-bind="form.drawer">
    <SectionCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <TextField v-bind="form.text('gifif')" />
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
      <CheckField v-bind="form.check('link2')" />
      <CheckField v-bind="form.check('noclamp')" />
      <CheckField v-bind="form.check('link1')" />
      <TextField v-bind="form.text('descr')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('interfaces.tunnels.gif.remove.title')"
      :message="t('interfaces.tunnels.gif.remove.message')"
      :label="t('interfaces.tunnels.gif.remove.label')"
      @confirm="remove(id)"
    />
  </FormDrawer>
</template>
