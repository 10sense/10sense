<script setup lang="ts">
import { computed, ref, watch } from 'vue'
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
import { certificateModel } from '../models'
import { reissueOffered } from '../stores/certificateWire'
import { useCertificatesStore, type CertificateFile } from '../stores/certificates'
import { epochOf, subjectOf } from '../stores/subject'
import { formatCertificateDate } from './certificateDate'
import CertificateReissue from './CertificateReissue.vue'
import SubjectInfo from './SubjectInfo.vue'

/**
 * Drawer of a certificate. Only its description can be changed, and the
 * firewall checks it as it is edited; everything else is read from the
 * certificate. It can be downloaded, reissued and removed.
 */
const props = defineProps<{ id: string }>()

const textBase = 'settings.certificates.certificates'
const { t } = useTranslation()
const text = useFieldText(textBase)
const { editor, removal, download } = useCertificatesStore()
const form = useRecordForm({
  schema: certificateModel,
  editor,
  id: () => props.id,
  closeTo: settingsPaths.certificatesCertificates,
  idPrefix: 'certificate',
  textBase,
})

const saved = computed(() => form.saved)
/** The name as saved, not as edited. */
const name = computed(() => saved.value?.descr ?? '')
const title = computed(() => name.value || t('settings.certificates.certificates.title_one'))
/** Its id is a hash, not a uuid: kept outside the configuration, upstream never writes it. */
const external = computed(() => !props.id.includes('-'))
const hasKey = computed(() => saved.value?.has_key === '1')
const hasCertificate = computed(() => (saved.value?.crt_payload ?? '').trim() !== '')
const hasRequest = computed(() => (saved.value?.csr_payload ?? '').trim() !== '')
const inUse = computed(() => saved.value?.in_use === '1')
const subject = computed(() => (saved.value ? subjectOf(saved.value) : null))
const offer = computed(() => (saved.value ? reissueOffered(saved.value) : null))

/** The label of the value that the record has in a select. */
const labelOf = (key: 'caref' | 'cert_type') =>
  form.options(key).find(({ value }) => value === saved.value?.[key])?.label ?? ''

/** The names of a kind, a line each, as one line. */
const namesOf = (key: 'altnames_dns' | 'altnames_ip' | 'altnames_uri' | 'altnames_email') =>
  (saved.value?.[key] ?? '').split('\n').join(', ')

/** Protects the PKCS #12 archive; typed here, sent with the request and kept nowhere else. */
const password = ref('')

// Another certificate is not for the password of this one.
watch(
  () => props.id,
  () => (password.value = '')
)

function saveFile(type: CertificateFile) {
  void download.run(props.id, type, name.value, type === 'pkcs12' ? password.value : undefined)
}

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}

const fileButtons = computed(() =>
  [
    hasCertificate.value && 'crt',
    hasRequest.value && 'csr',
    hasKey.value && 'prv',
    hasKey.value && hasCertificate.value && 'pkcs12',
  ].filter((type): type is CertificateFile => type !== false)
)
</script>

<template>
  <RecordForm
    :form="form"
    :title="title"
    :read-only="external"
  >
    <FormCard :title="text.section('certificate')">
      <InfoList
        :items="[
          [
            text.label('caref'),
            saved?.caref
              ? labelOf('caref')
              : $t('settings.certificates.certificates.issuer.self_signed'),
          ],
          [text.label('valid_from'), formatCertificateDate(epochOf(saved?.valid_from ?? ''))],
          [text.label('valid_to'), formatCertificateDate(epochOf(saved?.valid_to ?? ''))],
          [text.label('cert_type'), labelOf('cert_type')],
          [
            text.label('in_use'),
            inUse
              ? $t('settings.certificates.certificates.in_use.yes')
              : $t('settings.certificates.certificates.in_use.no'),
          ],
        ]"
      />
      <Notice
        v-if="external"
        variant="secondary"
      >
        {{ $t('settings.certificates.certificates.external') }}
      </Notice>
      <TextField
        v-else
        v-bind="form.text('descr')"
      />
    </FormCard>

    <SubjectInfo
      v-if="subject"
      :text-base="textBase"
      :subject="subject"
      :extra="[
        [text.label('altnames_dns'), namesOf('altnames_dns')],
        [text.label('altnames_ip'), namesOf('altnames_ip')],
        [text.label('altnames_uri'), namesOf('altnames_uri')],
        [text.label('altnames_email'), namesOf('altnames_email')],
      ]"
    />

    <SettingsCard :title="text.section('pem')">
      <template #notice>
        <ActionError :action="download" />
        <Notice
          v-if="!hasKey"
          variant="secondary"
        >
          {{ $t('settings.certificates.certificates.no_key') }}
        </Notice>
      </template>
      <template #info>
        <OutputBlock
          :label="text.section('pem')"
          :text="saved?.crt_payload ?? ''"
        />
      </template>
      <!-- Enter here downloads the archive, as it would otherwise save the description. -->
      <div
        v-if="hasKey && hasCertificate"
        @keydown.enter.prevent="saveFile('pkcs12')"
      >
        <TextField
          id="certificate-pkcs12-password"
          v-model="password"
          type="password"
          :label="$t('settings.certificates.certificates.pkcs12_password.label')"
          :help="$t('settings.certificates.certificates.pkcs12_password.help')"
        />
      </div>
      <template #actions>
        <DownloadButton
          v-for="type in fileButtons"
          :key="type"
          :loading="download.running === type"
          :disabled="download.busy"
          @click="saveFile(type)"
        >
          {{ $t(`settings.certificates.certificates.download.${type}`) }}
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
          {{ $t('settings.certificates.certificates.no_info') }}
        </Notice>
      </template>
    </SettingsCard>

    <CertificateReissue
      v-if="!external && offer"
      :id="id"
      :name="name"
      :offer="offer"
      :run="form.closeAfter"
    />

    <RecordRemoval
      v-if="!external"
      :id="form.id('danger')"
      :action="removal"
      :title="$t('settings.certificates.certificates.remove.title', { name })"
      :message="$t('settings.certificates.certificates.remove.message')"
      :label="$t('settings.certificates.certificates.remove.label')"
      :disabled="inUse"
      @confirm="remove(id)"
    >
      <template v-if="inUse">
        {{ $t('settings.certificates.certificates.remove.in_use') }}
      </template>
    </RecordRemoval>
  </RecordForm>
</template>
