<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { interfacesPaths } from '../../paths'
import { loopbackModel } from '../models'
import { useLoopbackStore } from '../stores/loopback'

/** Drawer of a loopback device (dialogLoopback.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { list, editor, removal } = useLoopbackStore()

const form = useModelForm({
  schema: loopbackModel,
  editor,
  id: () => props.id,
  closeTo: interfacesPaths.loopback,
  idPrefix: 'device-loopback',
  textBase: 'interfaces.devices.loopback',
})

/** The device as the list names it, else its description; upstream assigns it on save. */
const name = computed(
  () => list.rows.find((row) => row.id === props.id)?.device ?? form.saved?.description ?? ''
)

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('interfaces.devices.loopback.title_one') : t('interfaces.devices.loopback.add')"
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <TextField v-bind="form.text('deviceId')" />
      <TextField v-bind="form.text('description')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('interfaces.devices.loopback.remove.title')"
      :message="t('interfaces.devices.loopback.remove.message')"
      :label="t('interfaces.devices.loopback.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
