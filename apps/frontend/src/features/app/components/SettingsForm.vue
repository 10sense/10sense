<script setup lang="ts" generic="Form extends object, Options">
import AsyncStateFeedback from '@/features/app/components/AsyncStateFeedback.vue'
import DisabledHint from '@/features/app/components/DisabledHint.vue'
import PlaceholderCard from '@/features/app/components/PlaceholderCard.vue'
import { computed, ref, useTemplateRef, type ComponentPublicInstance } from 'vue'
import { BAlert, BButton, BForm, BLink } from 'bootstrap-vue-next'
import { useMessage } from '@/lib/useMessage'
import { useFieldErrors } from '@/features/app/composables/useFieldErrors'
import { useLiveChecks } from '@/features/app/composables/useLiveChecks'
import { useRemoteChecks } from '@/features/app/composables/useRemoteChecks'
import type { SettingsFormSlice } from '@/store/slices'
import { focusField } from '../composables/focusField'
import SaveButton from './SaveButton.vue'
import { keepFocus } from '../composables/keepFocus'

/**
 * The form of a tab that saves. A form tab puts it in the default slot of its
 * page frame (`SettingsPage`, `ServicePage`, `TabbedPage` or `ReportingPage`).
 * Under the fields, next to the Save button the user just pressed: the error
 * summary, the "saved but not applied" notice and Save. The fields are blocked
 * while the form loads or saves.
 */
const props = defineProps<{
  form: SettingsFormSlice<Form, Options>
  /** A field's element has the id `<idPrefix>-<field>`. */
  idPrefix: string
  fieldLabel: (field: string) => string
  /** Until the values first arrive: a placeholder card instead of a spinner. */
  skeleton?: boolean
  /** As wide as the page, e.g. above a table, instead of a form's width. */
  wide?: boolean
  /** The submit button's text, where Save does more (e.g. "Apply"); Save by default. */
  submitLabel?: string
}>()
defineSlots<{
  default(props: {
    form: Form
    options: Options
    errors: Record<string, string>
    /** The fields that must have a value, given the others. */
    required: readonly string[]
    /** The changed fields that pass their checks. */
    valid: readonly string[]
  }): unknown
}>()

const { render } = useMessage()
const values = computed(() => props.form.form)
/**
 * The slice outlives this component, and with it the errors of a save the user
 * has left behind: only a save of this visit, or one still running, shows them.
 */
const submitted = ref(props.form.saving)
const validations = computed(() => (submitted.value ? props.form.validations : {}))
const saveError = computed(() => (submitted.value ? props.form.saveError : null))
const answered = useFieldErrors(values, validations)
const markSubmitted = answered.markSubmitted
/** The form's own checks, as the user types: a failure keeps Save disabled. */
const live = useLiveChecks(
  values,
  () => props.form.saved,
  () => props.form.validator
)
/** The firewall's own checks, shortly after the user stops typing (`SettingsFormSlice.verify`). */
const remote = useRemoteChecks(
  values,
  () => props.form.saved,
  () => props.form.verify
)
const errors = computed(() => ({
  ...answered.errors.value,
  ...live.errors.value,
  ...remote.errors.value,
}))
const required = computed(() => [...new Set([...live.required.value, ...remote.required.value])])
const valid = computed(() =>
  [...new Set([...live.valid.value, ...remote.valid.value])].filter(
    (field) => errors.value[field] === undefined
  )
)
/** A check fails: Save stays disabled, and says why. */
const invalid = computed(() => live.invalid.value || remote.invalid.value)
/** In the order of the form's fields; those a save got back, not those as the user types. */
const fieldErrors = computed(() =>
  Object.keys(values.value ?? {}).flatMap((field) => {
    const message = answered.errors.value[field]
    return message ? [{ id: `${props.idPrefix}-${field}`, field, message }] : []
  })
)

const hasErrors = computed(() => saveError.value !== null || fieldErrors.value.length > 0)
/** Unlike `hasErrors`, also while editing the fields hides their messages. */
const wasRejected = computed(
  () => saveError.value !== null || Object.keys(validations.value).length > 0
)

const isBlocked = computed(() => props.form.loading || props.form.saving)
const isSaveBusy = computed(() => isBlocked.value || props.form.applying)
const save = computed(() => ({ busy: isSaveBusy.value }))

const saveButton = useTemplateRef<ComponentPublicInstance>('saveButton')
const focusFallback = () => saveButton.value?.$el as HTMLElement | undefined

const footer = useTemplateRef<HTMLElement>('footer')
/** A message pushes Save down, and the field in which Enter was pressed may be far above it. */
function showFooter() {
  // jsdom has no scrollIntoView.
  footer.value?.scrollIntoView?.({ block: 'nearest' })
}

async function submit() {
  if (isSaveBusy.value || !values.value) return
  submitted.value = true
  markSubmitted()
  // Blocking the form takes the focus from the field in which Enter was pressed.
  await keepFocus(() => props.form.save(), focusFallback)
  if (props.form.pending || hasErrors.value) showFooter()
}

function applyAgain() {
  // The notice goes when this succeeds, and its button with it.
  void keepFocus(() => props.form.apply(), focusFallback)
}
</script>

<template>
  <BForm
    class="settings-form"
    :class="{ 'settings-form-wide': wide }"
    novalidate
    @submit.prevent="submit"
  >
    <span
      class="visually-hidden"
      role="status"
      >{{ form.loading ? $t('common.loading') : form.saving ? $t('common.saving') : '' }}</span
    >
    <!-- While loading or saving: the cards fade in place and keep the keyboard out. -->
    <AsyncStateFeedback
      :loading="form.loading"
      :has-data="values !== null"
      :busy="form.saving"
    >
      <template #placeholder>
        <PlaceholderCard
          v-if="skeleton"
          fields
        />
        <div
          v-else
          class="settings-form-empty"
        />
      </template>
      <slot
        v-if="values"
        :form="values"
        :options="form.options as Options"
        :errors="errors"
        :required="required"
        :valid="valid"
      />
    </AsyncStateFeedback>

    <div ref="footer">
      <!-- bootstrap-vue-next 1.5.0 bug: BAlert always sets tabindex="0" (an extra tab stop on a non-interactive element). -->
      <!--
        bootstrap-vue-next 1.5.0 bug: a BAlert that is shown by turning model-value true gets its
        role and aria-live a frame after its content (useShowHide sets showRef in requestAnimationFrame),
        so the alert may not be announced. Mounted with model-value already true, it has them at once.
      -->
      <BAlert
        v-if="hasErrors"
        :model-value="true"
        variant="danger"
        no-animation
      >
        <p
          v-if="saveError"
          class="mb-0"
        >
          {{ render(saveError) }}
        </p>
        <p
          v-else-if="hasErrors"
          class="mb-0"
        >
          {{ $t('app.detail_form.rejected') }}
        </p>
        <ul
          v-if="fieldErrors.length > 0"
          class="mt-2 mb-0 ps-3"
        >
          <li
            v-for="{ id, field, message } in fieldErrors"
            :key="field"
          >
            <!--
              bootstrap-vue-next 1.5.0 bug: with the router installed, a BLink without `to` renders
              the invalid attributes to="" and replace="false" on its <a>.
            -->
            <BLink
              class="alert-link"
              :href="`#${id}`"
              @click.prevent="focusField(id)"
              >{{ fieldLabel(field) }}</BLink
            >
            <div>{{ message }}</div>
          </li>
        </ul>
      </BAlert>

      <!--
        Not a BAlert, which is always a live region (bootstrap-vue-next 1.5.0): the slice's toast
        already announces the failure.
      -->
      <div
        v-if="form.pending"
        class="alert alert-warning"
      >
        <p class="fw-semibold mb-1">
          {{
            wasRejected
              ? $t('settings.common.not_applied.earlier')
              : $t('settings.common.not_applied.text')
          }}
        </p>
        <p
          v-if="form.applyError"
          class="mb-2"
        >
          {{ render(form.applyError) }}
        </p>
        <BButton
          variant="primary"
          size="sm"
          :loading="form.applying && !form.saving"
          :loading-text="$t('common.loading')"
          :disabled="(form.applying && !form.saving) || form.saving"
          @click="applyAgain"
        >
          {{ $t('settings.common.not_applied.apply') }}
        </BButton>
      </div>

      <div class="d-flex justify-content-end mb-3">
        <DisabledHint :hint="invalid ? $t('app.form.invalid_hint') : undefined">
          <SaveButton
            ref="saveButton"
            v-bind="save"
            :label="submitLabel"
            :disabled="!values || invalid || remote.pending.value"
          />
        </DisabledHint>
      </div>
    </div>
  </BForm>
</template>

<style scoped>
.settings-form:not(.settings-form-wide) {
  max-width: 40rem;
}
/* Room for the fields during the first load, without a placeholder card. */
.settings-form-empty {
  min-height: 6rem;
}
</style>
