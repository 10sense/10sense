<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import ColorField from '@/features/app/components/form/ColorField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { firewallPaths } from '../../paths'
import { categoryModel } from '../models'
import { useCategoriesStore } from '../stores/categories'

/** Drawer of a category (categoryEdit.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useCategoriesStore()

const form = useRecordForm({
  schema: categoryModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.categories,
  idPrefix: 'firewall-category',
  textBase: 'firewall.categories',
  name: (saved) => saved.name,
  removal,
})
</script>

<template>
  <FormDrawer v-bind="form.drawer">
    <SectionCard>
      <ColorField v-bind="form.text('color')" />
      <TextField v-bind="form.text('name')" />
      <CheckField v-bind="form.check('auto')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </FormDrawer>
</template>
