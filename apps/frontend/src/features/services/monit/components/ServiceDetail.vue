<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/form/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { serviceModel, type ServiceForm } from '../models'
import { useMonitServicesStore } from '../stores/services'

/** Drawer of a service (services.xml); adds one without `id`. Its fields follow its type. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useMonitServicesStore()

/**
 * As upstream's ShowHideFields: a process is found by its PID file or a
 * pattern, a network by its address or interface (the other hides once one
 * is given), a remote host by its address; the system has nothing to start,
 * stop or depend on; the other types check a path.
 */
const filled = (value: string) => value.trim() !== ''
const located = (draft: ServiceForm) =>
  ['process', 'host', 'network', 'system'].includes(draft.type)
const process = (draft: ServiceForm) => draft.type === 'process'
const network = (draft: ServiceForm) => draft.type === 'network'
const checksPath = (draft: ServiceForm) => !located(draft)
const startable = (draft: ServiceForm) => draft.type !== 'system'

const form = useModelForm({
  schema: serviceModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.monitServices,
  idPrefix: 'monit-service',
  textBase: 'services.monit.services',
  dependsOn: {
    pidfile: ['match', 'type'],
    match: ['pidfile', 'type'],
    path: ['type'],
    address: ['interface', 'type'],
    interface: ['address', 'type'],
  },
  applies: {
    pidfile: (draft) => process(draft) && (filled(draft.pidfile) || !filled(draft.match)),
    match: (draft) => process(draft) && !filled(draft.pidfile),
    path: checksPath,
    timeout: checksPath,
    address: (draft) =>
      draft.type === 'host' ||
      (network(draft) && (filled(draft.address) || !filled(draft.interface))),
    interface: (draft) => network(draft) && !filled(draft.address),
    start: startable,
    stop: startable,
    depends: startable,
  },
})

/** The service as loaded or last saved, by its name. */
const name = computed(() => form.saved?.name ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('services.monit.services.title_one') : t('services.monit.services.add')"
  >
    <FormCard>
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('name')" />
      <TextField v-bind="form.text('description')" />
      <SelectField v-bind="form.select('type')" />
      <TextField
        v-if="form.applies('pidfile')"
        v-bind="form.text('pidfile')"
      />
      <TextField
        v-if="form.applies('match')"
        v-bind="form.text('match')"
      />
      <TextField
        v-if="form.applies('path')"
        v-bind="form.text('path')"
      />
      <TextField
        v-if="form.revealed('timeout')"
        v-bind="form.text('timeout')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('starttimeout')"
        v-bind="form.text('starttimeout')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.applies('address')"
        v-bind="form.text('address')"
      />
      <SelectField
        v-if="form.applies('interface')"
        v-bind="form.select('interface')"
      />
      <TextField
        v-if="form.applies('start')"
        v-bind="form.text('start')"
      />
      <TextField
        v-if="form.applies('stop')"
        v-bind="form.text('stop')"
      />
      <TagSelectField v-bind="form.tags('tests')" />
      <TagSelectField
        v-if="form.applies('depends')"
        v-bind="form.tags('depends')"
      />
      <TextField
        v-if="form.revealed('polltime')"
        v-bind="form.text('polltime')"
      />
      <CheckField
        v-if="form.revealed('invertpolltime')"
        v-bind="form.check('invertpolltime')"
      />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.monit.services.remove.title')"
      :message="t('services.monit.services.remove.message')"
      :label="t('services.monit.services.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
