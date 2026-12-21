<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import ColorField from '@/features/app/components/form/ColorField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { firewallPaths } from '../../paths'
import { categoryModel } from '../models'
import { useCategoriesStore } from '../stores/categories'

/** Drawer of a category (categoryEdit.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useCategoriesStore()

const form = useModelForm({
  schema: categoryModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.categories,
  idPrefix: 'firewall-category',
  textBase: 'firewall.categories',
})

/** The category as loaded or last saved, by its name. */
const name = computed(() => form.saved?.name ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('firewall.categories.title_one') : t('firewall.categories.new')"
  >
    <FormCard>
      <ColorField v-bind="form.text('color')" />
      <TextField v-bind="form.text('name')" />
      <CheckField v-bind="form.check('auto')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('firewall.categories.remove.title')"
      :message="t('firewall.categories.remove.message')"
      :label="t('firewall.categories.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
