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
import { neighborModel } from '../models'
import { useNeighborStore } from '../stores/neighbor'

/** Drawer of a static neighbor entry (dialogNeighbor.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useNeighborStore()

const form = useModelForm({
  schema: neighborModel,
  editor,
  id: () => props.id,
  closeTo: interfacesPaths.neighbors,
  idPrefix: 'neighbor',
  textBase: 'interfaces.neighbors',
})

/** The entry as loaded or last saved, by its description, else its address. */
const name = computed(() => form.saved?.descr || form.saved?.ipaddress || '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('interfaces.neighbors.title_one') : t('interfaces.neighbors.add')"
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <TextField v-bind="form.text('etheraddr')" />
      <TextField v-bind="form.text('ipaddress')" />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('interfaces.neighbors.remove.title')"
      :message="t('interfaces.neighbors.remove.message')"
      :label="t('interfaces.neighbors.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
