<script setup lang="ts">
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

const { editor, removal } = useNeighborStore()

const form = useModelForm({
  schema: neighborModel,
  editor,
  id: () => props.id,
  closeTo: interfacesPaths.neighbors,
  idPrefix: 'neighbor',
  textBase: 'interfaces.neighbors',
  name: (saved) => saved.descr || saved.ipaddress,
  removal,
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <FormCard>
      <RecordHeading
        v-if="form.name"
        :name="form.name"
      />
      <TextField v-bind="form.text('etheraddr')" />
      <TextField v-bind="form.text('ipaddress')" />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
