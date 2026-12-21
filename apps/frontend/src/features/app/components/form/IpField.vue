<script setup lang="ts">
import { computed, nextTick, onScopeDispose, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { formatList } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import { useFormContext } from '@/features/app/composables/useFormChecks'
import HelpTip from './HelpTip.vue'
import RequiredMark from './RequiredMark.vue'
import { anyNetworks, parseIp } from './ipToken'

/**
 * Labelled input for IP addresses or subnets, entered as tokens. Enter, Tab,
 * space, comma or leaving the field turns the typed text into a token; invalid
 * text stays in the field. The value is a comma-separated string, which is how
 * the API writes lists. Text that does not parse keeps a surrounding form
 * invalid, and is `v-model:invalid` besides.
 */
const props = withDefaults(
  defineProps<{
    id: string
    label: string
    /** Marks the label: the field must have a value. */
    required?: boolean
    help?: string
    error?: string
    placeholder?: string
    /** Accept several tokens; otherwise a new token replaces the old one. */
    multiple?: boolean
    subnets?: boolean
    ipv4?: boolean
    ipv6?: boolean
    /** With `subnets`, suggest "Any IPv4" / "Any IPv6". */
    offerAny?: boolean
    /** Accept host names too. */
    hostnames?: boolean
    /** Words accepted besides addresses, e.g. "dynamic". */
    keywords?: string[]
  }>(),
  {
    help: undefined,
    error: undefined,
    placeholder: undefined,
    subnets: false,
    ipv4: true,
    ipv6: true,
    offerAny: true,
    hostnames: false,
    keywords: undefined,
  }
)
const { t } = useTranslation()
const { render } = useMessage()
const model = defineModel<string>({ required: true })
/** True while the field holds text that is not part of the value. */
const invalid = defineModel<boolean>('invalid', { default: false })

const draft = ref('')
const focused = ref(false)
const dismissed = ref(false)
const active = ref(-1)

const tokens = computed(() => model.value.split(',').filter(Boolean))
const tokenLabel = (value: string) => {
  const any = props.subnets ? anyNetworks.find((a) => a.value === value) : undefined
  return any ? t(any.label) : value
}

const draftError = computed(() => {
  if (!draft.value) return undefined
  const parsed = parseIp(draft.value, props)
  return parsed.ok ? undefined : render(parsed.message)
})
// Inside a form, text that is no address keeps the form invalid until it is
// fixed, cleared or the field goes (`FormChecksContext.hold`). The hold goes by
// the field's id, and moves with it: a field reused at another place, such as a
// port's after an earlier port is removed, takes a new id.
const form = useFormContext()
watch(
  [() => props.id, draftError],
  ([id, message], previous) => {
    invalid.value = message !== undefined
    const before = previous?.[0]
    if (before !== undefined && before !== id) form?.hold(before, false)
    form?.hold(id, invalid.value)
  },
  { immediate: true }
)
onScopeDispose(() => form?.hold(props.id, false))

const suggestions = computed(() =>
  props.subnets && props.offerAny
    ? anyNetworks.filter((any) => props[any.family] && !tokens.value.includes(any.value))
    : []
)
const open = computed(
  () => focused.value && !dismissed.value && !draft.value && suggestions.value.length > 0
)
watch(open, () => (active.value = -1))

function add(values: string[]) {
  if (!values.length) return
  const next = props.multiple ? [...new Set([...tokens.value, ...values])] : values.slice(-1)
  model.value = next.join(',')
}

const remove = (value: string) => {
  model.value = tokens.value.filter((token) => token !== value).join(',')
}

/** Turns every valid piece of `text` into a token and keeps the rest typed. */
function commit(text = draft.value) {
  const valid: string[] = []
  const rejected: string[] = []
  for (const piece of text.split(/[\s,]+/).filter(Boolean)) {
    const parsed = parseIp(piece, props)
    if (parsed.ok) valid.push(parsed.value)
    else rejected.push(piece)
  }
  add(valid)
  draft.value = rejected.join(' ')
}

function pick(value: string) {
  add([value])
  dismissed.value = true
}

function onInput(value: string | number | null) {
  draft.value = String(value ?? '')
  dismissed.value = false
  // A separator ends the token, whether typed or pasted. The input has to see
  // the text first, or clearing it again would not reach the DOM.
  if (/[\s,]/.test(draft.value)) void nextTick(() => commit())
}

function onKeydown(event: KeyboardEvent) {
  const option = open.value ? suggestions.value[active.value] : undefined
  if (event.key === 'Enter') {
    // With nothing to add, Enter submits the form as in any other field.
    if (!option && !draft.value) return
    event.preventDefault()
    if (option) pick(option.value)
    else commit()
  } else if (event.key === 'Backspace' && !draft.value) {
    const [last] = tokens.value.slice(-1)
    if (last) remove(last)
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    if (!suggestions.value.length || draft.value) return
    event.preventDefault()
    dismissed.value = false
    const step = event.key === 'ArrowDown' ? 1 : -1
    const count = suggestions.value.length
    active.value = active.value < 0 && step < 0 ? count - 1 : (active.value + step + count) % count
  } else if (event.key === 'Escape' && open.value) {
    // Close the suggestions first, not the drawer around them.
    event.stopPropagation()
    dismissed.value = true
  }
}

function onBlur() {
  focused.value = false
  dismissed.value = false
  commit()
}

const describedBy = computed(
  () =>
    [
      props.help && `${props.id}-help`,
      `${props.id}-tokens`,
      draftError.value && `${props.id}-draft-error`,
      props.error && `${props.id}-error`,
    ]
      .filter(Boolean)
      .join(' ') || undefined
)
</script>

<template>
  <div class="field">
    <div class="d-flex align-center ga-1 mb-1">
      <label
        :for="id"
        class="field-label"
        >{{ label
        }}<RequiredMark
          v-if="required"
          :filled="tokens.length > 0"
      /></label>
      <HelpTip
        v-if="help"
        :id="`${id}-help`"
        :label="label"
        :text="help"
      />
    </div>

    <div
      class="ip-box rounded"
      :class="{ invalid: error || draftError }"
    >
      <v-chip
        v-for="token in tokens"
        :key="token"
        class="ip-token"
        size="small"
        :close-label="$t('app.ip_field.remove', { token: tokenLabel(token) })"
        closable
        @click:close="remove(token)"
      >
        {{ tokenLabel(token) }}
      </v-chip>

      <span class="ip-entry">
        <input
          :id="id"
          :value="draft"
          class="ip-input"
          :class="{ typing: draft }"
          :style="draft ? { width: `${draft.length + 2}ch` } : undefined"
          :placeholder="tokens.length ? undefined : placeholder"
          role="combobox"
          aria-autocomplete="list"
          :aria-expanded="open"
          :aria-controls="`${id}-suggestions`"
          :aria-activedescendant="open && active >= 0 ? `${id}-option-${active}` : undefined"
          :aria-invalid="error || draftError ? 'true' : undefined"
          :aria-describedby="describedBy"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          @input="onInput(($event.target as HTMLInputElement).value)"
          @keydown="onKeydown"
          @focus="focused = true"
          @click="dismissed = false"
          @blur="onBlur"
        />
        <span role="status">
          <span
            v-if="draftError"
            :id="`${id}-draft-error`"
            class="ip-tooltip"
            >{{ draftError }}</span
          >
        </span>
        <ul
          v-show="open"
          :id="`${id}-suggestions`"
          class="ip-suggestions bg-surface rounded elevation-4"
          role="listbox"
          :aria-label="$t('app.ip_field.suggestions', { label })"
        >
          <li
            v-for="(suggestion, i) in suggestions"
            :id="`${id}-option-${i}`"
            :key="suggestion.value"
            class="ip-suggestion"
            :class="{ active: i === active }"
            role="option"
            :aria-selected="i === active"
            @mousedown.prevent="pick(suggestion.value)"
          >
            {{ t(suggestion.label) }}
          </li>
        </ul>
      </span>
    </div>
    <span
      :id="`${id}-tokens`"
      class="d-sr-only"
      >{{
        tokens.length
          ? $t('app.ip_field.entered', { tokens: formatList(tokens.map(tokenLabel)) })
          : ''
      }}</span
    >

    <div
      :id="`${id}-error`"
      class="field-message text-error"
    >
      {{ error || '\u00a0' }}
    </div>
  </div>
</template>

<style scoped>
.ip-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
  min-height: 2.5rem;
  padding: 0.25rem 0.75rem;
  border: thin solid rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.ip-box:hover {
  border-color: rgb(var(--v-theme-on-surface));
}
.ip-box:focus-within {
  border-color: rgb(var(--v-theme-primary));
  outline: 1px solid rgb(var(--v-theme-primary));
}
.ip-box.invalid,
.ip-box.invalid:focus-within {
  border-color: rgb(var(--v-theme-error));
  outline-color: rgb(var(--v-theme-error));
}
.ip-token {
  overflow-wrap: anywhere;
  white-space: normal;
}
.ip-entry {
  position: relative;
  display: flex;
  flex: 1 0 4rem;
  min-width: 0;
}
.ip-input {
  width: 100%;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: inherit;
}
/* Text being typed looks like the token it will become. */
.ip-input.typing {
  max-width: 100%;
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: rgba(var(--v-theme-on-surface), var(--v-activated-opacity));
  font-size: 0.875rem;
}
.ip-tooltip {
  position: absolute;
  bottom: calc(100% + 0.6rem);
  left: 0;
  z-index: 10;
  padding: 0.25rem 0.6rem;
  border-radius: 4px;
  background: rgb(var(--v-theme-error));
  color: rgb(var(--v-theme-on-error));
  font-size: 0.875rem;
  white-space: nowrap;
}
.ip-tooltip::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 1rem;
  border: 0.35rem solid transparent;
  border-top-color: rgb(var(--v-theme-error));
}
.ip-suggestions {
  position: absolute;
  top: calc(100% + 0.5rem);
  left: 0;
  z-index: 10;
  min-width: 12rem;
  margin: 0;
  padding: 0.25rem 0;
  list-style: none;
  cursor: pointer;
}
.ip-suggestion {
  padding: 0.375rem 1rem;
}
.ip-suggestion:hover,
.ip-suggestion.active {
  background: rgba(var(--v-theme-on-surface), var(--v-hover-opacity));
}
.ip-suggestion.active {
  background: rgba(var(--v-theme-primary), var(--v-activated-opacity));
}
</style>
