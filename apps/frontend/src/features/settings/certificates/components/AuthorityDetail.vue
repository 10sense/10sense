<script setup lang="ts">
import { computed } from 'vue'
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
import { useAuthoritiesStore } from '../stores/authorities'
import { formatCertificateDate } from './certificateDate'
import SubjectInfo from './SubjectInfo.vue'

/**
 * Drawer of an authority. Its description and the serial of the next
 * certificate can be changed; everything else is read from its certificate.
 */
const props = defineProps<{ id: string }>()

const textBase = 'settings.certificates.authorities'
const { t } = useTranslation()
const text = useFieldText(textBase)
const { editor, removal, download } = useAuthoritiesStore()
const { draft, errors, save, closeAfter } = useRecordDrawer({
  editor,
  id: () => props.id,
  closeTo: settingsPaths.certificatesAuthorities,
})

/** The name as saved, not as edited. */
const name = computed(() => editor.detail?.name ?? '')
const title = computed(() => name.value || t('settings.certificates.authorities.title_one'))

function saveFile(type: 'crt' | 'prv') {
  void download.run(props.id, type, name.value)
}

function remove(id: string) {
  void closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <DetailForm
    v-slot="{ detail }"
    :title="title"
    :close-to="settingsPaths.certificatesAuthorities"
    form-id="authority-form"
    :editor="editor"
    @submit="save"
  >
    <template v-if="draft">
      <SettingsCard :title="text.section('authority')">
        <template #info>
          <InfoList
            :items="[
              [text.label('caref'), detail.issuer],
              [text.label('valid_from'), formatCertificateDate(detail.validFrom)],
              [text.label('valid_to'), formatCertificateDate(detail.validTo)],
              [text.label('key_type'), detail.keyType],
              [text.label('digest'), detail.digest],
              [text.label('ocsp_uri'), detail.ocspUri],
              [text.label('refcount'), String(detail.usages)],
            ]"
          />
        </template>
        <TextField
          id="authority-descr"
          v-model="draft.descr"
          :label="text.label('descr')"
          :error="errors.descr"
        />
        <TextField
          id="authority-serial"
          v-model="draft.serial"
          inputmode="numeric"
          :label="text.label('serial')"
          :help="text.help('serial')"
          :error="errors.serial"
        />
      </SettingsCard>

      <SubjectInfo
        :text-base="textBase"
        :subject="detail.subject"
      />

      <SettingsCard :title="text.section('pem')">
        <template #notice>
          <ActionError :action="download" />
          <Notice
            v-if="!detail.hasKey"
            variant="secondary"
          >
            {{ $t('settings.certificates.authorities.no_key') }}
          </Notice>
        </template>
        <template #info>
          <OutputBlock
            :label="text.section('pem')"
            :text="detail.certificate"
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
            v-if="detail.hasKey"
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
            v-if="detail.info"
            :label="text.section('info')"
            :text="detail.info"
          />
          <Notice
            v-else
            variant="secondary"
          >
            {{ $t('settings.certificates.authorities.no_info') }}
          </Notice>
        </template>
      </SettingsCard>

      <SettingsCard :title="text.section('remove')">
        <template #notice>
          <ActionError :action="removal" />
        </template>
        <template #actions>
          <RemoveButton
            :title="$t('settings.certificates.authorities.remove.title', { name })"
            :message="$t('settings.certificates.authorities.remove.message')"
            :label="$t('settings.certificates.authorities.remove.label')"
            :disabled="detail.usages > 0"
            @confirm="remove(id)"
          />
          <p
            v-if="detail.usages > 0"
            class="small text-body-secondary w-100 mb-0"
          >
            {{ $t('settings.certificates.authorities.remove.in_use') }}
          </p>
        </template>
      </SettingsCard>
    </template>
  </DetailForm>
</template>
