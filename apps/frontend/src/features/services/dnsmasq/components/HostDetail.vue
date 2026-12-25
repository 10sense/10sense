<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import { useRoute } from 'vue-router'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormGroup from '@/features/app/components/record/FormGroup.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { hostModel } from '../models'
import { hostName, useDnsmasqHostsStore, type HostPrefill } from '../stores/hosts'

/**
 * Drawer of a host (dialogHostOverride.xml); adds one without `id`, starting
 * with the values in the query (`host`, `ip`, `client_id`, `hwaddr`), as a
 * lease's "Add reservation" gives them.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const store = useDnsmasqHostsStore()
const { editor, removal } = store

const query = useRoute().query
const one = (key: string) => (typeof query[key] === 'string' ? query[key] : undefined)
const prefill: HostPrefill = {}
if (one('host')) prefill.host = one('host')
if (one('ip')) prefill.ip = [one('ip')!]
if (one('client_id')) prefill.client_id = one('client_id')
if (one('hwaddr')) prefill.hwaddr = [one('hwaddr')!]
// Before the drawer reads the new record.
store.prefill = prefill

const form = useModelForm({
  schema: hostModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.dnsmasqHosts,
  idPrefix: 'dnsmasq-host',
  textBase: 'services.dnsmasq.hosts',
  name: hostName,
  removal,
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <RecordHeading
        v-if="form.name"
        :name="form.name"
      />
      <TextField v-bind="form.text('host')" />
      <TextField v-bind="form.text('domain')" />
      <CheckField v-bind="form.check('local')" />
      <TagSelectField v-bind="form.tags('ip')" />
      <TagSelectField v-bind="form.tags('aliases')" />
      <TagSelectField v-bind="form.tags('cnames')" />

      <FormGroup :title="t('services.dnsmasq.hosts.sections.dhcp')">
        <TextField v-bind="form.text('client_id')" />
        <TagSelectField v-bind="form.tags('hwaddr')" />
        <TextField v-bind="form.text('lease_time')" />
        <SelectField v-bind="form.select('set_tag')" />
        <CheckField v-bind="form.check('ignore')" />
      </FormGroup>

      <FormGroup :title="t('services.dnsmasq.hosts.sections.informational')">
        <TextField v-bind="form.text('descr')" />
        <TextAreaField v-bind="form.text('comments')" />
      </FormGroup>
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
