<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { formatList } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import { BBadge, BButton, BFormInput, BFormInvalidFeedback } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import HelpTip from './HelpTip.vue'
import { anyNetworks, parseIp } from './ipToken'

/**
 * Labelled input for IP addresses or subnets, entered as tokens. Enter, Tab,
 * space, comma or leaving the field turns the typed text into a token; invalid
 * text stays in the field. The value is a comma-separated string, which is how
 * the API writes lists.
 */
const props = withDefaults(
  defineProps<{
    id: string
    label: string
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
watch(draftError, (message) => (invalid.value = message !== undefined), { immediate: true })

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
  <div class="mb-3">
    <div class="d-flex align-items-center gap-1 mb-2">
      <label
        :for="id"
        class="form-label mb-0"
        >{{ label }}</label
      >
      <HelpTip
        v-if="help"
        :id="`${id}-help`"
        :label="label"
        :text="help"
      />
    </div>

    <div
      class="form-control ip-box"
      :class="{ 'is-invalid': error || draftError }"
    >
      <BBadge
        v-for="token in tokens"
        :key="token"
        variant="secondary"
        class="ip-token"
      >
        {{ tokenLabel(token) }}
        <BButton
          variant="secondary"
          class="ip-remove"
          :aria-label="$t('app.ip_field.remove', { token: tokenLabel(token) })"
          @click="remove(token)"
        >
          <FontAwesomeIcon
            :icon="faXmark"
            aria-hidden="true"
          />
        </BButton>
      </BBadge>

      <span class="ip-entry">
        <BFormInput
          :id="id"
          :model-value="draft"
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
          @update:model-value="onInput"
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
          class="dropdown-menu show ip-suggestions"
          role="listbox"
          :aria-label="$t('app.ip_field.suggestions', { label })"
        >
          <li
            v-for="(suggestion, i) in suggestions"
            :id="`${id}-option-${i}`"
            :key="suggestion.value"
            class="dropdown-item"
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
      class="visually-hidden"
      >{{
        tokens.length
          ? $t('app.ip_field.entered', { tokens: formatList(tokens.map(tokenLabel)) })
          : ''
      }}</span
    >

    <BFormInvalidFeedback
      v-if="error"
      :id="`${id}-error`"
      force-show
    >
      {{ error }}
    </BFormInvalidFeedback>
  </div>
</template>

<style scoped>
.ip-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
  /* The warning icon of .is-invalid would sit among the tokens. */
  background-image: none;
}
.ip-box:focus-within {
  border-color: var(--bs-primary);
  box-shadow: 0 0 0 0.25rem rgba(var(--bs-primary-rgb), 0.25);
}
.ip-box.is-invalid:focus-within {
  border-color: var(--bs-danger);
  box-shadow: 0 0 0 0.25rem rgba(var(--bs-danger-rgb), 0.25);
}
.ip-token {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.875rem;
  overflow-wrap: anywhere;
  white-space: normal;
}
.ip-remove {
  --bs-btn-padding-x: 0.25rem;
  --bs-btn-padding-y: 0;
  --bs-btn-font-size: 0.75rem;
  --bs-btn-border-width: 0;
}
.ip-entry {
  position: relative;
  display: flex;
  flex: 1 0 4rem;
  min-width: 0;
}
.ip-input {
  width: 100%;
  min-height: 0;
  padding: 0;
  border: 0;
  background: transparent;
  box-shadow: none;
}
.ip-input:focus {
  background: transparent;
  box-shadow: none;
}
/* Text being typed looks like the token it will become. */
.ip-input.typing {
  max-width: 100%;
  padding: 0.1rem 0.5rem;
  border-radius: var(--bs-border-radius);
  background: var(--bs-secondary-bg);
  font-size: 0.875rem;
}
.ip-tooltip {
  position: absolute;
  bottom: calc(100% + 0.6rem);
  left: 0;
  z-index: 10;
  padding: 0.25rem 0.6rem;
  border-radius: var(--bs-border-radius);
  background: var(--bs-danger);
  color: #fff;
  font-size: 0.875rem;
  white-space: nowrap;
}
.ip-tooltip::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 1rem;
  border: 0.35rem solid transparent;
  border-top-color: var(--bs-danger);
}
.ip-suggestions {
  top: calc(100% + 0.5rem);
  left: 0;
  cursor: pointer;
}
</style>
