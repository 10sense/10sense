<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import DetailForm from '@/features/app/components/DetailForm.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useRecordDrawer } from '@/features/app/composables/useRecordDrawer'
import RemoveButton from '@/features/app/components/RemoveButton.vue'
import DownloadButton from '@/features/app/components/DownloadButton.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import InfoList from '../../components/common/InfoList.vue'
import Notice from '@/features/app/components/Notice.vue'
import OutputBlock from '../../components/common/OutputBlock.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { settingsPaths } from '../../paths'
import { useCertificatesStore, type CertificateFile } from '../stores/certificates'
import { formatCertificateDate } from './certificateDate'
import CertificateReissue from './CertificateReissue.vue'
import SubjectInfo from './SubjectInfo.vue'

/**
 * Drawer of a certificate. Only its description can be changed; everything else
 * is read from the certificate. It can be downloaded, reissued and removed.
 */
const props = defineProps<{ id: string }>()

const textBase = 'settings.certificates.certificates'
const { t } = useTranslation()
const text = useFieldText(textBase)
const { editor, removal, download } = useCertificatesStore()
const { draft, errors, save, closeAfter } = useRecordDrawer({
  editor,
  id: () => props.id,
  closeTo: settingsPaths.certificatesCertificates,
})

/** The name as saved, not as edited. */
const name = computed(() => editor.detail?.name ?? '')
const title = computed(() => name.value || t('settings.certificates.certificates.title_one'))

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
  void closeAfter(() => removal.run(id, name.value))
}

const fileButtons = (detail: { hasCertificate: boolean; hasRequest: boolean; hasKey: boolean }) =>
  [
    detail.hasCertificate && 'crt',
    detail.hasRequest && 'csr',
    detail.hasKey && 'prv',
    detail.hasKey && detail.hasCertificate && 'pkcs12',
  ].filter((type): type is CertificateFile => type !== false)
</script>

<template>
  <DetailForm
    v-slot="{ detail }"
    :title="title"
    :close-to="settingsPaths.certificatesCertificates"
    form-id="certificate-form"
    :editor="editor"
    :read-only="editor.detail?.external"
    @submit="save"
  >
    <template v-if="draft">
      <SettingsCard :title="text.section('certificate')">
        <template #info>
          <InfoList
            :items="[
              [
                text.label('caref'),
                detail.issuer || $t('settings.certificates.certificates.issuer.self_signed'),
              ],
              [text.label('valid_from'), formatCertificateDate(detail.validFrom)],
              [text.label('valid_to'), formatCertificateDate(detail.validTo)],
              [text.label('cert_type'), detail.certType],
              [
                text.label('in_use'),
                detail.inUse
                  ? $t('settings.certificates.certificates.in_use.yes')
                  : $t('settings.certificates.certificates.in_use.no'),
              ],
            ]"
          />
        </template>
        <template
          v-if="detail.external"
          #notice
        >
          <Notice variant="secondary">
            {{ $t('settings.certificates.certificates.external') }}
          </Notice>
        </template>
        <TextField
          v-if="!detail.external"
          id="certificate-descr"
          v-model="draft.descr"
          :label="text.label('descr')"
          :error="errors.descr"
        />
      </SettingsCard>

      <SubjectInfo
        :text-base="textBase"
        :subject="detail.subject"
        :extra="[
          [text.label('altnames_dns'), detail.altNames.dns.split('\n').join(', ')],
          [text.label('altnames_ip'), detail.altNames.ip.split('\n').join(', ')],
          [text.label('altnames_uri'), detail.altNames.uri.split('\n').join(', ')],
          [text.label('altnames_email'), detail.altNames.email.split('\n').join(', ')],
        ]"
      />

      <SettingsCard :title="text.section('pem')">
        <template #notice>
          <ActionError :action="download" />
          <Notice
            v-if="!detail.hasKey"
            variant="secondary"
          >
            {{ $t('settings.certificates.certificates.no_key') }}
          </Notice>
        </template>
        <template #info>
          <OutputBlock
            :label="text.section('pem')"
            :text="detail.certificate"
          />
        </template>
        <!-- Enter here downloads the archive, as it would otherwise save the description. -->
        <div
          v-if="detail.hasKey && detail.hasCertificate"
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
            v-for="type in fileButtons(detail)"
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
            v-if="detail.info"
            :label="text.section('info')"
            :text="detail.info"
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
        v-if="!detail.external"
        :id="id"
        :name="name"
        :offer="detail.reissue"
        :run="closeAfter"
      />

      <SettingsCard
        v-if="!detail.external"
        :title="text.section('remove')"
      >
        <template #notice>
          <ActionError :action="removal" />
        </template>
        <template #actions>
          <RemoveButton
            :title="$t('settings.certificates.certificates.remove.title', { name })"
            :message="$t('settings.certificates.certificates.remove.message')"
            :label="$t('settings.certificates.certificates.remove.label')"
            :disabled="detail.inUse"
            @confirm="remove(id)"
          />
          <p
            v-if="detail.inUse"
            class="small text-body-secondary w-100 mb-0"
          >
            {{ $t('settings.certificates.certificates.remove.in_use') }}
          </p>
        </template>
      </SettingsCard>
    </template>
  </DetailForm>
</template>
