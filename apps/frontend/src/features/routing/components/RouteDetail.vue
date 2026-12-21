<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { routeModel } from '../models'
import { routingPaths } from '../paths'
import { routeLabel, useStaticRoutesStore } from '../stores/staticRoutes'

/**
 * Drawer of a static route (upstream's dialogEditRoute.xml); adds one without
 * `id`. The firewall checks it as it is edited.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useStaticRoutesStore()

const form = useModelForm({
  schema: routeModel,
  editor,
  id: () => props.id,
  closeTo: routingPaths.staticRoutes,
  idPrefix: 'route',
  textBase: 'routing.routes',
})

/** The route as loaded or last saved, as messages name it. */
const name = computed(() =>
  routeLabel({ description: form.saved?.descr ?? '', network: form.saved?.network ?? '' })
)

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('routing.routes.edit') : t('routing.routes.new')"
  >
    <FormCard>
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <TextField v-bind="form.text('network')" />
      <SelectField v-bind="form.select('gateway')" />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('routing.routes.remove.title', { name })"
      :message="t('routing.routes.remove.message', { name })"
      :label="t('routing.routes.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
