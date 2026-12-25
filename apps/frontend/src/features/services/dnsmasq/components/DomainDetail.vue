<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { domainModel } from '../models'
import { useDnsmasqDomainsStore } from '../stores/domains'

/** Drawer of a domain override (dialogDomainOverride.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useDnsmasqDomainsStore()

const form = useModelForm({
  schema: domainModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.dnsmasqDomains,
  idPrefix: 'dnsmasq-domain',
  textBase: 'services.dnsmasq.domains',
  name: (saved) => saved.domain,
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
      <TextField v-bind="form.text('domain')" />
      <TextField v-bind="form.text('descr')" />
      <TextField v-bind="form.text('sequence')" />
      <TextField v-bind="form.text('ip')" />
      <TextField v-bind="form.text('port')" />
      <TextField v-bind="form.text('srcip')" />
      <SelectField v-bind="form.select('ipset')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
