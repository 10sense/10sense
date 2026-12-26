<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useEditorDraft } from '@/features/app/composables/useEditorDraft'
import RemoveButton from '@/features/app/components/RemoveButton.vue'
import DownloadButton from '../../components/DownloadButton.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import DeniedNotice from '@/features/app/components/DeniedNotice.vue'
import Notice from '@/features/app/components/Notice.vue'
import OutputBlock from '../../components/OutputBlock.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import { settingsPaths } from '../../paths'
import {
  revocationReasons,
  useRevocationStore,
  type RevocationMethod,
  type RevocationReason,
} from '../stores/revocation'

// TODO(live-validation): stays on `FormDrawer` and `useEditorDraft`, as `useRecordForm` needs a
// model editor and a revocation list is not a model record (its form holds a reason per
// certificate). Move it to `useRecordForm` with the live check of the non-MVC pages: see
// `stores/revocation.ts`.

/**
 * Drawer of an authority's revocation list: the list's settings, one reason per
 * certificate, what openssl says of the list, and the actions on it.
 *
 * An authority whose private key is not on the firewall can only import a list.
 * Saving is not confirmed: it signs and publishes at once, as the card says.
 */
const props = defineProps<{ id: string }>()

const textBase = 'settings.certificates.revocation'
const { t } = useTranslation()
const text = useFieldText(textBase)
const { list, editor, removal, download } = useRevocationStore()
const { draft, save, closeAfter, pending } = useEditorDraft({
  editor,
  id: () => props.id,
  closeTo: settingsPaths.certificatesRevocation,
})

// The list view loads the rows when it is mounted, also when the drawer is opened by its URL.
const row = computed(() => list.rows.find(({ id }) => id === props.id))
// Unknown until the row is, or with it: Save is not offered meanwhile, and the store refuses.
const hasKey = computed(() => row.value?.hasKey ?? false)
const isKnown = computed(() => row.value?.hasKey !== undefined)

type DrawerState = { state?: 'loading' } | { state: 'error' | 'empty'; message: string }
/** What the drawer shows instead of the authority's row. */
const notice = computed((): DrawerState => {
  if (isKnown.value) return {}
  if (list.loading) return { state: 'loading' }
  // Refused: a notice of its own. Any other failure is a toast of the page behind.
  if (list.error) return {}
  if (row.value) {
    return { state: 'error', message: t('settings.certificates.revocation.errors.key_unknown') }
  }
  return { state: 'empty', message: t('settings.common.drawer.not_found') }
})

const name = computed(() => row.value?.name ?? '')

/** Without a key the firewall cannot sign: the method is import, whatever the list was. */
const method = computed({
  get: (): RevocationMethod => (hasKey.value ? (draft.value?.method ?? 'internal') : 'existing'),
  set: (value) => {
    if (draft.value) draft.value.method = value
  },
})
const methods = computed(() =>
  (editor.detail?.methods ?? []).filter(({ value }) => hasKey.value || value === 'existing')
)

const reasonOptions = computed(() => [
  { value: '', label: text.option('reason', 'not_revoked') },
  ...revocationReasons.map(([value, reason]) => ({
    value,
    label: text.option('reason', reason),
  })),
])

/** The list that is saved has revoked certificates: an imported save forgets them. */
const hasEntries = computed(() =>
  Object.values(editor.detail?.form.reasons ?? {}).some((reason) => reason !== '')
)
const dropsEntries = computed(() => method.value === 'existing' && hasEntries.value)
/** An imported list has no entries to show: an internal save replaces it by the chosen ones. */
const replacesImport = computed(
  () =>
    method.value === 'internal' &&
    editor.detail?.form.method === 'existing' &&
    !!editor.detail.hasList
)

/** A filter only for an authority with so many certificates that a list is hard to scan. */
const FILTER_FROM = 10
const filter = ref('')
const certificates = computed(() => editor.detail?.certificates ?? [])
const shown = computed(() => {
  const wanted = filter.value.trim().toLowerCase()
  return certificates.value.flatMap((certificate, index) =>
    certificate.name.toLowerCase().includes(wanted) ? [{ ...certificate, index }] : []
  )
})
const revokedCount = computed(
  () => Object.values(draft.value?.reasons ?? {}).filter((reason) => reason !== '').length
)

/** A description that several certificates share (a renewal keeps it) says which by its id. */
const repeated = computed(() => {
  const seen = new Set<string>()
  const twice = new Set<string>()
  for (const { name } of certificates.value) (seen.has(name) ? twice : seen).add(name)
  return twice
})
const labelOf = ({ id, name }: { id: string; name: string }) =>
  repeated.value.has(name)
    ? t('settings.certificates.revocation.revoked.duplicate', { name, id })
    : name

function setReason(id: string, value: string) {
  if (!draft.value) return
  const reason = revocationReasons.find(([code]) => code === value)?.[0] ?? ''
  // Replaced, not changed in place: the draft is a shallow copy of the saved form.
  draft.value.reasons = { ...draft.value.reasons, [id]: reason satisfies RevocationReason }
}

function saveFile(kind: 'crl' | 'ocsp') {
  void download.run(props.id, kind, name.value)
}

function remove() {
  void closeAfter(() => removal.run(props.id, name.value))
}
</script>

<template>
  <!-- Never clean: a save signs the list anew, also unchanged (upstream `CrlController::setAction`). -->
  <FormDrawer
    v-slot="{ detail }"
    :title="name || $t('settings.certificates.revocation.title_one')"
    :close-to="settingsPaths.certificatesRevocation"
    form-id="revocation-form"
    :verifying="pending"
    :read-only="!isKnown"
    :editor="editor"
    @submit="save"
  >
    <template v-if="draft">
      <!-- Always mounted, for its live region. -->
      <StateNotice v-bind="notice" />
      <DeniedNotice
        v-if="!isKnown && list.denied"
        :error="list.error"
      />

      <template v-if="isKnown">
        <SectionCard
          :title="text.section('list')"
          :description="hasKey ? $t('settings.certificates.revocation.save_applies') : undefined"
        >
          <template #notice>
            <Notice
              v-if="!hasKey"
              variant="warning"
            >
              {{ $t('settings.certificates.revocation.no_key') }}
            </Notice>
            <Notice
              v-if="dropsEntries"
              variant="warning"
            >
              {{ $t('settings.certificates.revocation.warnings.import_drops') }}
            </Notice>
            <Notice
              v-if="replacesImport"
              variant="warning"
            >
              {{ $t('settings.certificates.revocation.warnings.internal_replaces') }}
            </Notice>
          </template>
          <SelectField
            id="revocation-method"
            v-model="method"
            :label="text.label('method')"
            :options="methods"
            name="method"
          />
          <TextField
            id="revocation-descr"
            v-model="draft.descr"
            :label="text.label('descr')"
            name="descr"
          />
          <template v-if="method === 'internal'">
            <TextField
              id="revocation-serial"
              v-model="draft.serial"
              inputmode="numeric"
              :label="text.label('serial')"
              :help="text.help('serial')"
              name="serial"
            />
            <TextField
              id="revocation-lifetime"
              v-model="draft.lifetime"
              inputmode="numeric"
              :label="text.label('lifetime')"
              name="lifetime"
            />
          </template>
          <template v-else>
            <TextAreaField
              id="revocation-text"
              v-model="draft.text"
              monospace
              :label="text.label('text')"
              :help="text.help('text')"
              name="text"
            />
          </template>
        </SectionCard>

        <SectionCard
          v-if="method === 'internal'"
          :title="text.section('revoked')"
          :description="$t('settings.certificates.revocation.revoked.description', { name })"
        >
          <template #notice>
            <Notice variant="info">
              {{ $t('settings.certificates.revocation.revoked.replaces') }}
            </Notice>
          </template>
          <p
            v-if="certificates.length === 0"
            class="text-medium-emphasis"
          >
            {{ $t('settings.certificates.revocation.revoked.empty') }}
          </p>
          <template v-else>
            <TextField
              v-if="certificates.length > FILTER_FROM"
              id="revocation-filter"
              v-model="filter"
              :label="$t('settings.certificates.revocation.revoked.filter')"
              @keydown.enter.prevent
            />
            <p
              v-if="certificates.length > FILTER_FROM"
              class="text-body-small text-medium-emphasis"
            >
              {{
                $t('settings.certificates.revocation.revoked.summary', {
                  revoked: revokedCount,
                  total: certificates.length,
                })
              }}
            </p>
            <p
              v-if="shown.length === 0"
              class="text-medium-emphasis"
            >
              {{ $t('settings.certificates.revocation.revoked.none_match') }}
            </p>
            <SelectField
              v-for="certificate in shown"
              :id="`revocation-reason-${certificate.index}`"
              :key="certificate.id"
              :model-value="draft.reasons[certificate.id] ?? ''"
              :label="labelOf(certificate)"
              :options="reasonOptions"
              @update:model-value="setReason(certificate.id, $event)"
            />
          </template>
        </SectionCard>

        <SectionCard
          v-if="detail.hasList"
          :title="text.section('info')"
        >
          <template #notice>
            <ActionError :action="download" />
          </template>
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
              {{ $t('settings.certificates.revocation.no_info') }}
            </Notice>
          </template>
          <template #actions>
            <DownloadButton
              :loading="download.running === 'crl'"
              :disabled="download.busy"
              @click="saveFile('crl')"
            >
              {{ $t('settings.certificates.revocation.download_crl') }}
            </DownloadButton>
            <DownloadButton
              :loading="download.running === 'ocsp'"
              :disabled="download.busy"
              @click="saveFile('ocsp')"
            >
              {{ $t('settings.certificates.revocation.download_ocsp') }}
            </DownloadButton>
          </template>
        </SectionCard>

        <SectionCard
          v-if="detail.hasList"
          :title="text.section('remove')"
        >
          <template #notice>
            <ActionError :action="removal" />
          </template>
          <template #actions>
            <RemoveButton
              :title="$t('settings.certificates.revocation.remove.title', { name })"
              :message="$t('settings.certificates.revocation.remove.message')"
              :label="$t('settings.certificates.revocation.remove.label')"
              @confirm="remove"
            />
          </template>
        </SectionCard>
      </template>
    </template>
  </FormDrawer>
</template>
