<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedFields from '@/features/app/components/form/AdvancedFields.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { serviceModel, type ServiceForm } from '../models'
import { useMonitServicesStore } from '../stores/services'

/** Drawer of a service (services.xml); adds one without `id`. Its fields follow its type. */
const props = defineProps<{ id?: string }>()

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
  name: (saved) => saved.name,
  removal,
  defaults: true,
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
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <RecordHeading
        v-if="form.name"
        :name="form.name"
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
      <AdvancedFields v-bind="form.panel('timeout', 'starttimeout', 'polltime', 'invertpolltime')">
        <TextField
          v-if="form.applies('timeout')"
          v-bind="form.text('timeout')"
        />
        <TextField v-bind="form.text('starttimeout')" />
        <TextField v-bind="form.text('polltime')" />
        <CheckField v-bind="form.check('invertpolltime')" />
      </AdvancedFields>
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
