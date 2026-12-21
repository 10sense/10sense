<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { useDhcpInterfaceOptions } from '../composables/useDhcpInterfaces'
import { bootModel } from '../models'
import { bootName, useDnsmasqBootsStore } from '../stores/boots'

/** Drawer of a DHCP boot option (dialogDHCPboot.xml); adds one without `id`.
 * Its description names it, so the card has no heading. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useDnsmasqBootsStore()

const form = useModelForm({
  schema: bootModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.dnsmasqBoot,
  idPrefix: 'dnsmasq-boot',
  textBase: 'services.dnsmasq.boots',
})

const interfaces = useDhcpInterfaceOptions(
  () => form.options('interface'),
  () => form.saved?.interface
)

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, form.saved ? bootName(form.saved) : ''))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('services.dnsmasq.boots.title_one') : t('services.dnsmasq.boots.add')"
  >
    <FormCard>
      <TextField v-bind="form.text('description')" />
      <SelectField
        v-bind="form.select('interface')"
        :options="interfaces"
      />
      <TagSelectField v-bind="form.tags('tag')" />
      <TextField v-bind="form.text('filename')" />
      <TextField v-bind="form.text('servername')" />
      <TextField v-bind="form.text('address')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.dnsmasq.boots.remove.title')"
      :message="t('services.dnsmasq.boots.remove.message')"
      :label="t('services.dnsmasq.boots.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
