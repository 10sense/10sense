<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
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
  name: (saved) => routeLabel({ description: saved.descr, network: saved.network }),
  removal,
})
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('routing.routes.edit') : t('routing.routes.new')"
  >
    <SectionCard>
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <TextField v-bind="form.text('network')" />
      <SelectField v-bind="form.select('gateway')" />
      <TextField v-bind="form.text('descr')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
