<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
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

const { t } = useTranslation()
const { editor, removal } = useDnsmasqDomainsStore()

const form = useModelForm({
  schema: domainModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.dnsmasqDomains,
  idPrefix: 'dnsmasq-domain',
  textBase: 'services.dnsmasq.domains',
})

/** The override as loaded or last saved, by its domain. */
const name = computed(() => form.saved?.domain ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('services.dnsmasq.domains.title_one') : t('services.dnsmasq.domains.add')"
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <TextField v-bind="form.text('domain')" />
      <TextField v-bind="form.text('descr')" />
      <TextField
        v-bind="form.text('sequence')"
        inputmode="numeric"
      />
      <TextField v-bind="form.text('ip')" />
      <TextField
        v-bind="form.text('port')"
        inputmode="numeric"
      />
      <TextField v-bind="form.text('srcip')" />
      <SelectField v-bind="form.select('ipset')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.dnsmasq.domains.remove.title')"
      :message="t('services.dnsmasq.domains.remove.message')"
      :label="t('services.dnsmasq.domains.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
