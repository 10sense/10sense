<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import ActionError from '@/features/app/components/ActionError.vue'
import DownloadButton from '@/features/app/components/DownloadButton.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import Notice from '@/features/app/components/Notice.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import RecordForm from '@/features/app/components/record/RecordForm.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import InfoList from '../../components/common/InfoList.vue'
import OutputBlock from '../../components/common/OutputBlock.vue'
import { settingsPaths } from '../../paths'
import { authorityModel } from '../models'
import { useAuthoritiesStore } from '../stores/authorities'
import { epochOf, subjectOf } from '../stores/subject'
import { formatCertificateDate } from './certificateDate'
import SubjectInfo from './SubjectInfo.vue'

/**
 * Drawer of an authority. Its description and the serial of the next
 * certificate can be changed, and the firewall checks them as they are edited;
 * everything else is read from its certificate.
 */
const props = defineProps<{ id: string }>()

const textBase = 'settings.certificates.authorities'
const { t } = useTranslation()
const text = useFieldText(textBase)
const { editor, removal, download } = useAuthoritiesStore()
const form = useRecordForm({
  schema: authorityModel,
  editor,
  id: () => props.id,
  closeTo: settingsPaths.certificatesAuthorities,
  idPrefix: 'authority',
  textBase,
})

/** The name as saved, not as edited. */
const name = computed(() => form.saved?.descr ?? '')
const title = computed(() => name.value || t('settings.certificates.authorities.title_one'))
const saved = computed(() => form.saved)
const hasKey = computed(() => saved.value?.has_key === '1')
const usages = computed(() => Number(saved.value?.refcount) || 0)
const subject = computed(() => (saved.value ? subjectOf(saved.value) : null))

/** The label of the value that the record has in a select. */
const labelOf = (key: 'caref' | 'key_type' | 'digest') =>
  form.options(key).find(({ value }) => value === saved.value?.[key])?.label ?? ''

function saveFile(type: 'crt' | 'prv') {
  void download.run(props.id, type, name.value)
}

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <RecordForm
    :form="form"
    :title="title"
  >
    <FormCard :title="text.section('authority')">
      <InfoList
        :items="[
          [text.label('caref'), labelOf('caref')],
          [text.label('valid_from'), formatCertificateDate(epochOf(saved?.valid_from ?? ''))],
          [text.label('valid_to'), formatCertificateDate(epochOf(saved?.valid_to ?? ''))],
          [text.label('key_type'), labelOf('key_type')],
          [text.label('digest'), labelOf('digest')],
          [text.label('ocsp_uri'), saved?.ocsp_uri ?? ''],
          [text.label('refcount'), String(usages)],
        ]"
      />
      <TextField v-bind="form.text('descr')" />
      <TextField
        v-bind="form.text('serial')"
        inputmode="numeric"
      />
    </FormCard>

    <SubjectInfo
      v-if="subject"
      :text-base="textBase"
      :subject="subject"
    />

    <SettingsCard :title="text.section('pem')">
      <template #notice>
        <ActionError :action="download" />
        <Notice
          v-if="!hasKey"
          variant="secondary"
        >
          {{ $t('settings.certificates.authorities.no_key') }}
        </Notice>
      </template>
      <template #info>
        <OutputBlock
          :label="text.section('pem')"
          :text="saved?.crt_payload ?? ''"
        />
      </template>
      <template #actions>
        <DownloadButton
          :loading="download.running === 'crt'"
          :disabled="download.busy"
          @click="saveFile('crt')"
        >
          {{ $t('settings.certificates.authorities.download_certificate') }}
        </DownloadButton>
        <DownloadButton
          v-if="hasKey"
          :loading="download.running === 'prv'"
          :disabled="download.busy"
          @click="saveFile('prv')"
        >
          {{ $t('settings.certificates.authorities.download_key') }}
        </DownloadButton>
      </template>
    </SettingsCard>

    <SettingsCard :title="text.section('info')">
      <template #info>
        <OutputBlock
          v-if="saved?.info"
          :label="text.section('info')"
          :text="saved.info"
        />
        <Notice
          v-else
          variant="secondary"
        >
          {{ $t('settings.certificates.authorities.no_info') }}
        </Notice>
      </template>
    </SettingsCard>

    <RecordRemoval
      :id="form.id('danger')"
      :action="removal"
      :title="$t('settings.certificates.authorities.remove.title', { name })"
      :message="$t('settings.certificates.authorities.remove.message')"
      :label="$t('settings.certificates.authorities.remove.label')"
      :disabled="usages > 0"
      @confirm="remove(id)"
    >
      <template v-if="usages > 0">
        {{ $t('settings.certificates.authorities.remove.in_use') }}
      </template>
    </RecordRemoval>
  </RecordForm>
</template>
