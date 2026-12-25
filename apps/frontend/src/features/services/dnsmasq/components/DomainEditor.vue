<script setup lang="ts">
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { servicesPaths } from '../../paths'
import { domainModel } from '../models'
import { useDnsmasqDomainsStore } from '../stores/domains'

/** Drawer of a domain override (dialogDomainOverride.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useDnsmasqDomainsStore()

const form = useRecordForm({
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
  <FormDrawer v-bind="form.drawer">
    <SectionCard>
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
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </FormDrawer>
</template>
