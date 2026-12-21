<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { useRoute } from 'vue-router'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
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
})

/** The host as loaded or last saved, by its FQDN, else its first address. */
const name = computed(() => (form.saved ? hostName(form.saved) : ''))

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('services.dnsmasq.hosts.title_one') : t('services.dnsmasq.hosts.add')"
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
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
        <TextField
          v-bind="form.text('lease_time')"
          inputmode="numeric"
        />
        <SelectField v-bind="form.select('set_tag')" />
        <CheckField v-bind="form.check('ignore')" />
      </FormGroup>

      <FormGroup :title="t('services.dnsmasq.hosts.sections.informational')">
        <TextField v-bind="form.text('descr')" />
        <TextAreaField v-bind="form.text('comments')" />
      </FormGroup>
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.dnsmasq.hosts.remove.title')"
      :message="t('services.dnsmasq.hosts.remove.message')"
      :label="t('services.dnsmasq.hosts.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
