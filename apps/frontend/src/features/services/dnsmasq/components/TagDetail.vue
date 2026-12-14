<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import RecordForm from '@/features/app/components/record/RecordForm.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { servicesPaths } from '../../paths'
import { tagModel } from '../models'
import { useDnsmasqTagsStore } from '../stores/tags'

/** Drawer of a DHCP tag (dialogDHCPtag.xml); adds one without `id`. Its one
 * field names it, so the card has no heading. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useDnsmasqTagsStore()

const form = useRecordForm({
  schema: tagModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.dnsmasqTags,
  idPrefix: 'dnsmasq-tag',
  textBase: 'services.dnsmasq.tags',
})

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, form.saved?.tag ?? ''))
}
</script>

<template>
  <RecordForm
    :form="form"
    :title="id ? t('services.dnsmasq.tags.title_one') : t('services.dnsmasq.tags.add')"
  >
    <FormCard>
      <TextField v-bind="form.text('tag')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.dnsmasq.tags.remove.title')"
      :message="t('services.dnsmasq.tags.remove.message')"
      :label="t('services.dnsmasq.tags.remove.label')"
      @confirm="remove(id)"
    />
  </RecordForm>
</template>
