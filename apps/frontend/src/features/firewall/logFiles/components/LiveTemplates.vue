<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiContentSave, mdiContentSavePlus, mdiDelete } from '@mdi/js'
import { msg } from '@shared/i18n/message'
import ActionError from '@/features/app/components/ActionError.vue'
import ConfirmPopover from '@/features/app/components/ConfirmPopover.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import FilterField from '@/features/app/components/filter/FilterField.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import { bus } from '@/lib/bus'
import { sameFilters, toTemplate, type LiveFilter } from '../liveFilter'
import { useLiveTemplatesStore } from '../stores/liveTemplates'

/**
 * Upstream's filter templates of the Live View: choosing one sets the filters
 * and whether to match all or any of them, None clears them. The current
 * filters are saved as a new template, or over the chosen one. The chosen
 * template stays chosen when the filters change, so Update means that one.
 */
const props = defineProps<{
  filters: readonly LiveFilter[]
  any: boolean
}>()
/** Both at once: the view keeps them in one URL. */
const emit = defineEmits<{ apply: [filters: LiveFilter[], any: boolean] }>()

const store = useLiveTemplatesStore()
const { t } = useTranslation()
// The tooltips hang on a span around each button: a disabled button takes no
// pointer, and would not say why it is off.
const id = 'firewall-live-template'

onMounted(() => void store.list.load())

/** '' for None. A removed template is no longer chosen. */
const chosenId = ref('')
const chosen = computed(() => store.list.rows.find(({ id }) => id === chosenId.value) ?? null)

const options = computed(() => [
  { value: '', label: t('firewall.log_files.live.templates.none') },
  ...store.list.rows.map(({ id, name }) => ({ value: id, label: name })),
])

function choose(value: string) {
  chosenId.value = value
  const template = chosen.value
  if (!template) return emit('apply', [], false)
  emit('apply', template.filters, template.any)
  if (template.unread.length > 0)
    bus.emit('notify', {
      severity: 'warning',
      message: msg('firewall.log_files.live.templates.unread', { count: template.unread.length }),
    })
}

/** The current filters as a template keeps them; null when a value holds a comma. */
const body = computed(() => toTemplate(props.filters, props.any))
const busy = computed(() => store.add.busy || store.update.busy || store.removal.busy)

/** A button's label, or why the filters cannot be kept: a value holds a comma. */
const label = (text: string) =>
  props.filters.length > 0 && !body.value ? t('firewall.log_files.live.templates.comma') : text
const saveLabel = computed(() => label(t('firewall.log_files.live.templates.save_as')))
const updateLabel = computed(() => label(t('firewall.log_files.live.templates.update')))

const changed = computed(
  () =>
    chosen.value !== null &&
    (chosen.value.any !== props.any || !sameFilters(chosen.value.filters, props.filters))
)
/** The chosen template could take the filters: changed, and not left without any. */
const updatable = computed(
  () =>
    changed.value &&
    body.value !== null &&
    (props.filters.length > 0 || (chosen.value?.unread.length ?? 0) > 0)
)

const naming = ref(false)
const name = ref('')

async function saveAs() {
  const named = name.value.trim()
  if (!named || !body.value) return
  if (!(await store.add.run(named, body.value))) return
  naming.value = false
  name.value = ''
  chosenId.value = store.added ?? ''
}

/** The filters this view could not read stay in the template. */
function update() {
  const template = chosen.value
  const kept = template && toTemplate(props.filters, props.any, template.unread)
  if (template && kept) void store.update.run(template, kept)
}

async function remove() {
  if (chosen.value && (await store.removal.run(chosen.value))) chosenId.value = ''
}
</script>

<template>
  <LoadErrorNotice :error="store.list.error">
    <div
      class="d-flex align-center ga-1"
      role="group"
      :aria-label="$t('firewall.log_files.live.templates.title')"
    >
      <FilterField
        :id="id"
        :label="$t('firewall.log_files.live.templates.template')"
        hide-label
      >
        <OptionSelect
          :id="id"
          :model-value="chosen?.id ?? ''"
          :options="options"
          small
          @update:model-value="choose"
        />
      </FilterField>
      <v-menu
        v-model="naming"
        location="bottom end"
        :close-on-content-click="false"
      >
        <template #activator="{ props: menu }">
          <v-tooltip
            :text="saveLabel"
            location="top"
          >
            <template #activator="{ props: tooltip }">
              <span v-bind="tooltip">
                <v-icon-button
                  v-bind="{ ...menu, 'aria-haspopup': 'dialog' }"
                  :icon="mdiContentSavePlus"
                  :disabled="!body || filters.length === 0 || (chosen !== null && !changed) || busy"
                  :loading="store.add.busy"
                  :aria-label="saveLabel"
                />
              </span>
            </template>
          </v-tooltip>
        </template>
        <v-card
          role="dialog"
          :aria-labelledby="`${id}-save-title`"
          width="20rem"
          class="pa-3"
        >
          <v-form @submit.prevent="saveAs">
            <strong
              :id="`${id}-save-title`"
              class="d-block mb-2"
            >
              {{ $t('firewall.log_files.live.templates.save_as') }}
            </strong>
            <v-text-field
              v-model="name"
              :placeholder="$t('firewall.log_files.live.templates.name')"
              hide-details
              autofocus
              class="mb-2"
            />
            <ActionError :action="store.add" />
            <div class="d-flex justify-end ga-2">
              <v-btn
                variant="text"
                size="small"
                :text="$t('common.cancel')"
                @click="naming = false"
              />
              <v-btn
                type="submit"
                color="primary"
                variant="flat"
                size="small"
                :loading="store.add.busy"
                :disabled="!name.trim()"
                :text="$t('common.save')"
              />
            </div>
          </v-form>
        </v-card>
      </v-menu>
      <v-tooltip
        :text="updateLabel"
        location="top"
      >
        <template #activator="{ props: tooltip }">
          <span v-bind="tooltip">
            <v-icon-button
              :icon="mdiContentSave"
              :disabled="!updatable || busy"
              :loading="store.update.busy"
              :aria-label="updateLabel"
              @click="update"
            />
          </span>
        </template>
      </v-tooltip>
      <ConfirmPopover
        :title="$t('firewall.log_files.live.templates.remove_title')"
        :message="
          $t('firewall.log_files.live.templates.remove_message', { name: chosen?.name ?? '' })
        "
        :confirm-label="$t('common.remove')"
        @confirm="remove"
      >
        <template #target="{ triggerAttrs }">
          <v-tooltip
            :text="$t('firewall.log_files.live.templates.remove')"
            location="top"
          >
            <template #activator="{ props: tooltip }">
              <span v-bind="tooltip">
                <v-icon-button
                  v-bind="triggerAttrs"
                  :icon="mdiDelete"
                  :disabled="!chosen || busy"
                  :loading="store.removal.busy"
                  :aria-label="$t('firewall.log_files.live.templates.remove')"
                />
              </span>
            </template>
          </v-tooltip>
        </template>
      </ConfirmPopover>
    </div>
  </LoadErrorNotice>
</template>
