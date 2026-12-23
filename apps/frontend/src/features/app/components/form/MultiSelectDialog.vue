<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import { useTranslation } from 'i18next-vue'
import { useEventListener } from '@vueuse/core'
import { mdiFileTree } from '@mdi/js'
import { formatNumber } from '@/lib/format'
import type { Option } from '@shared/zod/common.dto'
import AppDialog from '../AppDialog.vue'
import SearchField from './SearchField.vue'
import { groupOptions, withUnknown, type GroupOf } from './multiSelectOptions'

/**
 * The many options of a `MultiSelectField` in groups: how many are selected and
 * where, and a button that opens them as a tree in a dialog. The dialog works on
 * a draft, which only Apply writes to the model.
 *
 * The dialog has the window's height whatever the tree shows, so that filtering or opening a
 * group does not move the controls.
 *
 * The tree gets the visible options only, so that a group's checkbox never
 * changes one that the search or "Selected only" hides.
 */
const props = defineProps<{
  /** The field's id. The button has the id `<id>-toggle`, for `focusField` and specs. */
  id: string
  /** The dialog's title. */
  label: string
  options: Option[]
  groupOf: GroupOf
  /** Id of the element with the field's label. */
  labelledby: string
  describedby?: string
  invalid?: boolean
  disabled?: boolean
}>()
const model = defineModel<string[]>({ required: true })

const { t } = useTranslation()
const { smAndDown } = useDisplay()

/** An option that is not offered is on its own, whatever its id looks like. */
function nodesOf(options: Option[]) {
  const offered = new Set(props.options)
  return groupOptions(options, (option) =>
    offered.has(option) ? props.groupOf(option) : undefined
  )
}
/** The number of selected options and of all, by group. */
const countsOf = (options: Option[], selected: Set<string>) =>
  new Map(
    nodesOf(options).map(({ value, children = [] }) => [
      value,
      {
        selected: children.filter((child) => selected.has(child.value)).length,
        total: children.length,
      },
    ])
  )

/** The selected options by group, with their number, and those of their own. */
const summary = computed<{ value: string; title: string; count?: number }[]>(() => {
  const chosen = new Set(model.value)
  const selected = withUnknown(props.options, model.value).filter(({ value }) => chosen.has(value))
  // Disabled, it cannot be opened to see them.
  if (props.disabled) return selected.map(({ value, label }) => ({ value, title: label }))
  return nodesOf(selected).map(({ value, title, children }) => ({
    value,
    title,
    count: children?.length,
  }))
})

const isOpen = ref(false)
const draft = ref<string[]>([])
/** What was selected on opening: listed until closing, also when it is not offered. */
const openedWith = ref<string[]>([])
const query = ref('')
/** What was selected when "Selected only" was switched on, so that a click hides nothing. */
const only = ref<Set<string>>()
const openGroups = ref<string[]>([])

watch(isOpen, (opened) => {
  if (!opened) return
  draft.value = [...model.value]
  openedWith.value = [...model.value]
  query.value = ''
  only.value = undefined
  openGroups.value = []
})

function apply() {
  model.value = draft.value
  isOpen.value = false
}

const allOptions = computed(() => withUnknown(props.options, openedWith.value))
const counts = computed(() => countsOf(allOptions.value, new Set(draft.value)))

const needle = computed(() => query.value.trim().toLowerCase())
const visible = computed(() =>
  allOptions.value.filter(
    ({ value, label }) =>
      (!only.value || only.value.has(value)) && label.toLowerCase().includes(needle.value)
  )
)
const nodes = computed(() => nodesOf(visible.value))

/** The selected ones of the visible options; writing it leaves the hidden ones as they are. */
const visibleDraft = computed({
  get: () => {
    const shown = new Set(visible.value.map(({ value }) => value))
    return draft.value.filter((value) => shown.has(value))
  },
  set: (selected) => {
    const shown = new Set(visible.value.map(({ value }) => value))
    draft.value = [...draft.value.filter((value) => !shown.has(value)), ...selected]
  },
})

const selectedOnly = computed({
  get: () => !!only.value,
  set: (on) => (only.value = on ? new Set(draft.value) : undefined),
})

// A search opens the groups with matches; without one they are closed, as at first.
watch([needle, selectedOnly], ([text], [before]) => {
  if (text) openGroups.value = nodes.value.filter((n) => n.children).map((n) => n.value)
  else if (before) openGroups.value = []
})

// While the dialog opens, the focus is still in the drawer around the field, or nowhere:
// Escape is not for that drawer, which listens on the document too.
useEventListener(
  document,
  'keydown',
  (event) => {
    if (!isOpen.value || event.key !== 'Escape') return
    if ((event.target as Element | null)?.closest?.('.v-overlay-container')) return
    event.preventDefault()
    isOpen.value = false
  },
  { capture: true }
)

const status = computed(() => {
  if (needle.value) return t('app.multi_select.matches', { count: visible.value.length })
  return visible.value.length === 0 ? t('app.multi_select.none') : ''
})
</script>

<template>
  <div>
    <!-- On the line of the label, which floats. A `v-input` knows when the form is read-only:
         while it is saved. -->
    <v-input
      v-slot="{ isReadonly }"
      class="float-end"
      hide-details
    >
      <AppDialog
        v-model="isOpen"
        :title="label"
        :fullscreen="smAndDown"
        height="100%"
        initial-focus="input[type=search]"
        wide
      >
        <!-- Named with the field's label: "Edit Privileges". The focus goes back to it. -->
        <template #activator="{ props: activator }">
          <v-btn
            v-bind="activator"
            :id="`${id}-toggle`"
            variant="text"
            density="compact"
            :prepend-icon="mdiFileTree"
            :color="invalid ? 'error' : undefined"
            :disabled="disabled || isReadonly.value"
            :aria-labelledby="`${id}-toggle ${labelledby}`"
            :aria-describedby="[`${id}-selection`, describedby].filter(Boolean).join(' ')"
            :aria-invalid="invalid ? 'true' : undefined"
          >
            {{ $t('app.multi_select.edit') }}
          </v-btn>
        </template>
        <template #toolbar>
          <div class="d-flex flex-wrap align-center ga-4">
            <SearchField
              v-model="query"
              :label="$t('app.multi_select.filter')"
            />
            <v-switch
              v-model="selectedOnly"
              :label="$t('app.multi_select.selected_only')"
              hide-details
            />
          </div>
          <p
            class="text-body-small text-medium-emphasis mt-2 mb-0"
            role="status"
          >
            {{ status }}
          </p>
        </template>
        <v-treeview
          v-if="nodes.length"
          v-model:opened="openGroups"
          v-model:selected="visibleDraft"
          :items="nodes"
          :aria-label="label"
          density="compact"
          items-registration="props"
          select-strategy="classic"
          selected-color="primary"
          selectable
        >
          <!-- Not cut off in a narrow window: it is what the user agrees to. -->
          <template #title="{ title }">
            <span class="text-wrap">{{ title }}</span>
          </template>
          <template #append="{ item }">
            <span
              v-if="item.children"
              class="text-body-small text-medium-emphasis"
            >
              {{ $t('app.multi_select.group_count', counts.get(item.value)!) }}
            </span>
          </template>
        </v-treeview>
        <template #footer="{ cancel }">
          <v-btn
            variant="outlined"
            @click="cancel"
          >
            {{ $t('common.cancel') }}
          </v-btn>
          <v-btn
            color="primary"
            variant="flat"
            @click="apply"
          >
            {{ $t('common.apply') }}
          </v-btn>
        </template>
      </AppDialog>
    </v-input>
    <!-- As wide as the field, so that it goes under the label and the button. -->
    <div
      :id="`${id}-selection`"
      class="d-flex flex-column w-100"
    >
      <div>
        {{
          model.length
            ? $t('app.multi_select.selected', { count: model.length })
            : $t('app.multi_select.none')
        }}
      </div>
      <div
        v-if="summary.length"
        class="d-flex flex-wrap ga-2 mt-1"
      >
        <v-fade-transition
          appear
          group
          hide-on-leave
        >
          <v-chip
            v-for="{ value, title, count } in summary"
            :key="value"
          >
            {{ title }}
            <template
              v-if="count"
              #append
            >
              <span class="bg-info rounded-pill px-2 ms-2 text-body-small">{{
                formatNumber(count)
              }}</span>
            </template>
          </v-chip>
        </v-fade-transition>
      </div>
    </div>
  </div>
</template>
