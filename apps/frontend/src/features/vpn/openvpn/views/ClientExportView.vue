<script setup lang="ts">
import { mdiDownload } from '@mdi/js'
import { computed, onMounted, shallowRef, toRef, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import ActionError from '@/features/app/components/ActionError.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormFields from '@/features/app/components/form/FormFields.vue'
import { formFieldsContext } from '@/features/app/components/form/settingsLayout'
import SearchField from '@/features/app/components/form/SearchField.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDraft } from '@/features/app/composables/useDraft'
import { useFormChecks } from '@/features/app/composables/useFormChecks'
import { formatList } from '@/lib/format'
import type { ModelValue } from '@/lib/model/wire'
import DeniedNotice from '@/features/app/components/DeniedNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { exportFields } from '../fields'
import {
  exportForm,
  exportValidator,
  inapplicable,
  useOpenvpnClientExportStore,
  type ExportAccount,
} from '../stores/clientExport'

/**
 * Client export: the export settings of a server, then the certificates of its
 * CA, each downloaded as a client's file with those settings. A download saves
 * the settings for the server, as upstream's page does; there is no Save.
 */
const store = useOpenvpnClientExportStore()
const { sources, accounts, download } = store
const { t } = useTranslation()

onMounted(() => void sources.load())

/** The first server's form, once servers and export types are known. */
const seed = computed(() => {
  const [first] = store.servers
  return first ? exportForm(first, store.templates) : null
})
const { draft } = useDraft(seed)

const options = computed(() => ({
  server: store.servers.map((server) => ({ value: server.id, label: server.name })),
  template: store.templates.map((template) => ({ value: template.id, label: template.name })),
}))

const hidden = computed(() => (draft.value ? inapplicable(draft.value, store.templates) : []))

/**
 * The chosen server's form as the firewall holds it: what the checks tell
 * changes from, so another server's presets do not count as edits.
 */
const baseline = computed(() => {
  const server = store.servers.find((entry) => entry.id === draft.value?.server)
  return server ? exportForm(server, store.templates) : seed.value
})

const checks = useFormChecks({
  values: draft,
  saved: baseline,
  validator: exportValidator,
  verify: () => undefined,
  validations: toRef(store, 'validations'),
  skip: () => hidden.value,
  fields: () => (draft.value ? fields : undefined),
})
const { invalid } = checks
/** The settings' fields, which the template places with `FormFields`. */
const fields = formFieldsContext({
  fields: () => exportFields,
  textBase: () => 'vpn.openvpn_export',
  idPrefix: () => 'openvpn-export',
  values: () => draft.value,
  options: () => options.value,
  hidden: () => hidden.value,
  checks,
  update,
})

/** Another server brings its own presets, as upstream's page fills them in. */
function update(key: string, value: ModelValue) {
  if (!draft.value) return
  const server = key === 'server' && store.servers.find((entry) => entry.id === value)
  draft.value = server ? exportForm(server, store.templates) : { ...draft.value, [key]: value }
}

const search = shallowRef('')

const serverId = computed(() => (draft.value ? String(draft.value.server) : ''))
watch(
  serverId,
  (id) => {
    search.value = ''
    // The messages and certificates of another server, or of an earlier visit,
    // do not belong to this one: none of them may show, nor be downloaded.
    store.validations = {}
    accounts.clear()
    if (id) void accounts.load(id)
  },
  { immediate: true }
)
/** The certificates whose name or user holds the search text. */
const shownAccounts = computed(() => {
  const needle = search.value.trim().toLowerCase()
  const rows = accounts.data ?? []
  if (!needle) return rows
  return rows.filter((account) =>
    [account.description, ...account.users].some((text) => text.toLowerCase().includes(needle))
  )
})

/** The accounts, or before them the servers, without which it is not known whose to load. */
const accountsLoading = computed(() => accounts.loading || (!serverId.value && sources.loading))

const accountName = (account: ExportAccount) =>
  account.certref ? account.description : t('vpn.openvpn_export.accounts.none')

function save(account: ExportAccount) {
  if (!draft.value || invalid.value) return
  checks.markSubmitted()
  void download.run(draft.value, account)
}
</script>

<template>
  <TabPage :error="[sources.error, accounts.error]">
    <DeniedNotice
      v-if="sources.denied"
      :error="sources.error"
    />
    <v-row>
      <v-col
        cols="12"
        md="6"
      >
        <v-form-column class="default-form-width">
          <SectionCard
            v-if="draft"
            :title="$t('vpn.openvpn_export.sections.settings')"
            :description="$t('vpn.openvpn_export.sections.settings_description')"
          >
            <FormFields />
          </SectionCard>
        </v-form-column>
      </v-col>
      <v-col
        cols="12"
        md="6"
      >
        <section aria-labelledby="openvpn-export-accounts">
          <TableContainer
            :empty="sources.data ? store.servers.length === 0 : null"
            :denied="accounts.denied"
          >
            <template #empty>{{ $t('vpn.openvpn_export.empty') }}</template>

            <h2
              id="openvpn-export-accounts"
              class="text-title-large mb-2"
            >
              {{ $t('vpn.openvpn_export.accounts.title') }}
            </h2>

            <TableToolbar
              :refreshable="!!serverId"
              :loading="accounts.loading"
              @refresh="accounts.load(serverId)"
            >
              <SearchField
                v-model="search"
                :label="$t('vpn.openvpn_export.accounts.search')"
              />
            </TableToolbar>

            <p class="text-body-small text-medium-emphasis mb-2">
              {{ $t('vpn.openvpn_export.accounts.description') }}
            </p>

            <v-alert
              v-if="invalid"
              color="warning"
              class="mb-2"
              >{{ $t('vpn.openvpn_export.invalid') }}</v-alert
            >

            <ActionError :action="download" />

            <ListTable
              :caption="$t('vpn.openvpn_export.accounts.caption')"
              :rows="shownAccounts"
              :row-key="(account) => account.certref || '-'"
              :loading="accountsLoading"
              :empty-text="accounts.data ? $t('vpn.openvpn_export.accounts.no_match') : undefined"
            >
              <template #header>
                <th scope="col">{{ $t('vpn.openvpn_export.accounts.columns.certificate') }}</th>
                <th scope="col">{{ $t('vpn.openvpn_export.accounts.columns.users') }}</th>
                <th scope="col">
                  <span class="d-sr-only">{{
                    $t('vpn.openvpn_export.accounts.columns.actions')
                  }}</span>
                </th>
              </template>
              <template #row="{ row }">
                <th
                  scope="row"
                  :class="{ 'text-medium-emphasis': !row.certref }"
                >
                  {{ accountName(row) }}
                </th>
                <td>
                  <template v-if="row.users.length">{{ formatList(row.users) }}</template>
                  <span
                    v-else
                    class="text-disabled"
                    >–</span
                  >
                </td>
                <td class="text-end">
                  <v-btn
                    variant="flat"
                    size="small"
                    :title="$t('vpn.openvpn_export.download_named', { name: accountName(row) })"
                    :aria-label="
                      $t('vpn.openvpn_export.download_named', { name: accountName(row) })
                    "
                    :loading="download.running === row.certref"
                    :disabled="download.busy || invalid"
                    @click="save(row)"
                  >
                    <v-icon
                      :icon="mdiDownload"
                      aria-hidden="true"
                    />
                  </v-btn>
                </td>
              </template>
            </ListTable>
          </TableContainer>
        </section>
      </v-col>
    </v-row>
  </TabPage>
</template>
