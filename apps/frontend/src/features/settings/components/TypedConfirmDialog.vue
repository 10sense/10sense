<script setup lang="ts">
import { computed, nextTick, shallowRef, useId, watch } from 'vue'
import { BForm, BModal, BSpinner } from 'bootstrap-vue-next'
import TextField from '@/features/app/components/form/TextField.vue'

/**
 * Modal confirmation for an action that cannot be undone: the user types
 * `word` (exactly, case included, but spaces around it do not matter) before
 * the confirm button works. Emits `confirm` once and stays open: the caller
 * runs the action, sets `busy` meanwhile, and closes the dialog through
 * v-model. If `busy` ends while the dialog is still open, the action failed and
 * can be confirmed again; `error` then says why. An `error` that is set without
 * `busy` having changed also allows another confirmation. The word has to be
 * typed again after every failure. A clear `error` does not unlock. An `error` from before
 * the dialog was opened is not shown, until the action runs again or `error`
 * changes.
 *
 * The focus goes back to the button that opened the dialog, provided that it is
 * not natively disabled by the time the dialog closes.
 *
 * bootstrap-vue-next 1.5.0: BModal does not set aria-modal, hence the
 * attribute below. Its `lazy` is left out: a lazy modal keeps an empty extra
 * tab stop, meant for modals with nothing to focus.
 */
const props = defineProps<{
  title: string
  /** What confirming does. */
  effect: string
  /** The word to type. */
  word: string
  confirmLabel: string
  /** The confirmed action is running: no second confirmation, no closing. */
  busy?: boolean
  /** Why the action failed. The caller clears it before it opens the dialog again. */
  error?: string
}>()
const emit = defineEmits<{ confirm: [] }>()
const open = defineModel<boolean>({ required: true })

const id = useId()
const formId = `${id}-form`
const wordId = `${id}-word`

const typed = shallowRef('')
/** Confirmed already, though the caller may not have set `busy` yet. */
const confirmed = shallowRef(false)
// An empty word would match an empty field, and remove the gate.
const matches = computed(() => props.word !== '' && typed.value.trim() === props.word)
const locked = computed(() => props.busy || confirmed.value)
/** Locked, the confirm button is not natively disabled, as that would lose the focus. */
const confirmAttrs = computed(() =>
  locked.value
    ? { 'aria-disabled': 'true' as const, class: 'v-btn--disabled pointer-events-auto' }
    : {}
)

/**
 * `error` still holds what it did when the dialog was last open: the caller
 * clears it when it opens the dialog again, but it must not depend on that.
 * It is current again once the action runs again or the caller sets one.
 */
const isStale = shallowRef(false)
const shownError = computed(() => (isStale.value || props.busy ? undefined : props.error))

watch(open, () => {
  typed.value = ''
  confirmed.value = false
  isStale.value = true
})
// After a failure the word has to be typed again: the outcome may be unknown.
watch(
  () => props.busy,
  (busy) => {
    confirmed.value = false
    isStale.value = false
    if (busy) return
    typed.value = ''
    void focusWord()
  }
)
// An error that arrives without `busy` having changed: confirm again, after typing the word again.
// Clearing an error unlocks nothing: the caller does that when it runs the action again.
watch(
  () => props.error,
  (error) => {
    if (!error) return
    confirmed.value = false
    isStale.value = false
    typed.value = ''
    void focusWord()
  }
)

/** Back to the field after a failure: the word is gone, so the confirm button is disabled and would drop the focus. */
async function focusWord() {
  await nextTick()
  if (open.value) document.getElementById(wordId)?.focus()
}

function confirm() {
  if (!matches.value || locked.value) return
  confirmed.value = true
  emit('confirm')
}
</script>

<template>
  <BModal
    v-model="open"
    :title="title"
    title-tag="h2"
    title-class="fs-5"
    aria-modal="true"
    :focus="`#${wordId}`"
    :header-close-label="$t('common.close')"
    :no-header-close="busy"
    :no-close-on-backdrop="busy"
    :no-close-on-esc="busy"
  >
    <p>{{ effect }}</p>
    <BForm
      :id="formId"
      novalidate
      @submit.prevent="confirm"
    >
      <TextField
        :id="wordId"
        v-model="typed"
        :label="$t('settings.typed_confirm.fields.word.label', { word })"
        :readonly="busy"
      />
    </BForm>
    <div role="alert">
      <!-- Not while busy, so that the same error is announced again. -->
      <v-alert
        v-if="shownError"
        color="error"
        role="none"
        class="mb-0"
      >
        {{ shownError }}
      </v-alert>
    </div>
    <template #footer="{ cancel }">
      <v-btn
        variant="outlined"
        :disabled="busy"
        @click="cancel"
      >
        {{ $t('common.cancel') }}
      </v-btn>
      <v-btn
        type="submit"
        :form="formId"
        color="error"
        variant="flat"
        :disabled="!matches"
        v-bind="confirmAttrs"
      >
        <BSpinner
          v-if="busy"
          small
          :label="$t('common.loading')"
        />
        {{ confirmLabel }}
      </v-btn>
    </template>
  </BModal>
</template>
