<script setup lang="ts" generic="Form extends object, Options">
import AsyncStateFeedback from '@/features/app/components/AsyncStateFeedback.vue'
import PlaceholderCard from '@/features/app/components/PlaceholderCard.vue'
import {
  computed,
  inject,
  nextTick,
  ref,
  useTemplateRef,
  watch,
  type ComponentPublicInstance,
} from 'vue'
import { useTranslation } from 'i18next-vue'
import { useMessage } from '@/lib/useMessage'
import { useFormChecks } from '@/features/app/composables/useFormChecks'
import type { SettingsFormSlice } from '@/store/slices'
import { focusField, focusFirstInvalid } from '../composables/focusField'
import { useFailureViewer } from '../composables/useFailureViewer'
import { useFieldText } from '../composables/useFieldText'
import LoadErrorNotice from './LoadErrorNotice.vue'
import SaveButton from './SaveButton.vue'
import { saveState } from './saveState'
import { fieldBinders, type FieldBinders } from './form/fieldBinders'
import { isCustomized } from './form/isCustomized'
import { formFieldsContext, type SettingsModel } from './form/settingsLayout'
import type { ModelOptions, ModelValue, ModelValues } from '@/lib/model/wire'
import { own } from '@/lib/own'
import { tabSampleKey } from './apiNotice'
import { keepFocus } from '../composables/keepFocus'
import { keepsTab } from '../formStays'
import { useUnsavedChanges } from '../leaveGuard'

/**
 * The form of a tab that saves. A form tab puts it in the default slot of its
 * `TabPage`. It fills its parent: the view sets the width, with a
 * `v-form-column` around it for a form's width, or nothing for the page's.
 * Under the fields, next to the Save button the user just pressed: the error
 * summary, the "saved but not applied" notice and Save. The fields are blocked
 * while the form loads or saves. When it did not load, the reason is shown in
 * place of the fields and Save (`form.loadError`); what is saved but not applied
 * can still be applied. Save while a check fails shows every message and goes to
 * the first field with one. Leaving the tab with unsaved edits asks first
 * (`installLeaveGuard`); a drawer over the tab leaves them be.
 */
const props = defineProps<{
  form: SettingsFormSlice<Form, Options>
  /** A field's element has the id `<idPrefix>-<field>`. */
  idPrefix: string
  /** A field's label in the error summary; with a `model` or a `textBase`, its own by default. */
  fieldLabel?: (field: string) => string
  /**
   * For a form whose template places each control itself, without a `model`:
   * the fields' texts are `<textBase>.fields.<key>`, which the slot's `bind`
   * gives the controls.
   */
  textBase?: string
  /** For a form of model fields: the slot places them with `FormFields`, `SettingsPanel` and `SettingsPanelCard`. */
  model?: SettingsModel
  /** The submit button's text, where Save does more (e.g. "Apply"); Save by default. */
  submitLabel?: string
  /**
   * Save has something to do without edits too, e.g. Apply, which also
   * reconfigures the service: the form is never `clean`.
   */
  savesUnchanged?: boolean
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
    /** With a `model` or a `textBase`: the binders of the fields, as a drawer's form has them. */
    bind: FieldBinders
  }): unknown
}>()

const { render } = useMessage()
const { t } = useTranslation()
// The base is fixed for the life of the form.
const textBase = props.model?.textBase ?? props.textBase
const text = textBase === undefined ? undefined : useFieldText(textBase)
const labelOf = (field: string) => props.fieldLabel?.(field) ?? text?.label(field) ?? field
const values = computed(() => props.form.form)
/**
 * The slice outlives this component, and with it the errors of a save the user
 * has left behind: only a save of this visit, or one still running, shows them.
 */
const submitted = ref(props.form.saving)
const validations = computed(() => (submitted.value ? props.form.validations : {}))
const saveError = computed(() => (submitted.value ? props.form.saveError : null))
/**
 * The firewall's answer to a save, the form's own checks as the user types and
 * the firewall's checks shortly after (`SettingsFormSlice.verify`). The fields
 * in the slot read theirs by name; a failure keeps Save disabled.
 */
/** The model's fields that do not apply to the values: not shown, so not checked either. */
const hidden = computed(() =>
  values.value ? (props.model?.hidden?.(values.value as ModelValues) ?? []) : []
)
const checks = useFormChecks({
  values,
  saved: () => props.form.saved,
  validator: () => props.form.validator,
  verify: () => props.form.verify,
  validations,
  skip: () => hidden.value,
  fields: () => (props.model && values.value ? fieldsContext : undefined),
})
const { errors, required, valid, invalid, markSubmitted } = checks
useUnsavedChanges({
  // The slice still holds the edits of an earlier visit until it has loaded again.
  // Samples cannot be saved: nothing is lost with them. Nor while it saves: the
  // edits are sent, and the slice goes on without the tab. Nor behind the notice
  // of a failed load, where nobody sees them.
  dirty: () =>
    checks.dirty.value &&
    !props.form.loading &&
    !props.form.loadError &&
    !props.form.saving &&
    !sample?.value,
  stays: keepsTab,
})
const fieldOf = (key: string) => props.model?.fields.find((field) => field.key === key)
function update(key: string, value: ModelValue) {
  if (values.value) (values.value as ModelValues)[key] = value
}
/** For what places the model's fields by key in the slot (`FormFields`, `SettingsPanel`). */
const fieldsContext = formFieldsContext({
  fields: () => props.model?.fields ?? [],
  textBase: () => props.model?.textBase ?? '',
  idPrefix: () => props.idPrefix,
  values: () => values.value as ModelValues | null,
  options: () => props.form.options as ModelOptions | null,
  hidden: () => hidden.value,
  checks,
  isCustomized(key) {
    const field = fieldOf(key)
    const defaults = props.model?.defaults
    return !!field && !!defaults && isCustomized(field, values.value as ModelValues, defaults)
  },
  update,
})
/** One control at a time in the slot, as in a drawer: `<TextField v-bind="bind.text('general.port')" />`. */
const bind = (text &&
  fieldBinders({
    idPrefix: props.idPrefix,
    text,
    requiredPlaceholder: t('app.form.required_placeholder'),
    valueOf: (key) => (values.value as ModelValues | null)?.[key],
    errorOf: (key) => own(errors.value, key),
    isRequired: (key) => required.value.includes(key),
    isValid: (key) => valid.value.includes(key),
    optionsOf: (key) => own((props.form.options ?? {}) as ModelOptions, key),
    inputmodeOf: (key) => props.form.validator?.inputmode?.(key),
    isReadonly: (key) => fieldOf(key)?.readonly === true,
    update,
  })) as FieldBinders
/** The order on the page, which the template sets; a field not drawn yet comes last. */
function byPosition(a: { id: string }, b: { id: string }) {
  const [first, second] = [document.getElementById(a.id), document.getElementById(b.id)]
  if (!first || !second) return Number(!first) - Number(!second)
  return first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
}
/** Those a save got back, not those as the user types. */
const fieldErrors = computed(() =>
  Object.keys(values.value ?? {})
    .flatMap((field) => {
      const message = checks.submitErrors.value[field]
      return message ? [{ id: `${props.idPrefix}-${field}`, field, message }] : []
    })
    .sort(byPosition)
)

// The notice below shows a failed apply, so it is not a toast as well.
useFailureViewer(() => props.form)

const hasErrors = computed(() => saveError.value !== null || fieldErrors.value.length > 0)
/** Unlike `hasErrors`, also while editing the fields hides their messages. */
const wasRejected = computed(
  () => saveError.value !== null || Object.keys(validations.value).length > 0
)

/** The tab shows samples: the fields can be tried, not saved. */
const sample = inject(tabSampleKey, undefined)

const isBlocked = computed(() => props.form.loading || props.form.saving)
const isSaveBusy = computed(() => isBlocked.value || props.form.applying)
const state = computed(() =>
  saveState({
    busy: isSaveBusy.value,
    blocked: !values.value || sample?.value,
    clean: !checks.dirty.value && !props.savesUnchanged,
    verifying: checks.pending.value,
    invalid: invalid.value,
  })
)

const formRoot = useTemplateRef<ComponentPublicInstance>('formRoot')
const saveButton = useTemplateRef<ComponentPublicInstance>('saveButton')
const loadNotice = useTemplateRef<{ notice: HTMLElement | null }>('loadNotice')
const saveRow = useTemplateRef<HTMLElement>('saveRow')
const focusFallback = () =>
  props.form.loadError
    ? loadNotice.value?.notice
    : (saveButton.value?.$el as HTMLElement | undefined)
// Save goes with the fields.
watch(
  () => !!props.form.loadError,
  async (failed) => {
    if (!failed) return
    await nextTick()
    if (saveRow.value?.contains(document.activeElement)) {
      loadNotice.value?.notice?.focus({ preventScroll: true })
    }
  }
)

const footer = useTemplateRef<HTMLElement>('footer')
/** A message pushes Save down, and the field in which Enter was pressed may be far above it. */
function showFooter() {
  // jsdom has no scrollIntoView.
  footer.value?.scrollIntoView?.({ block: 'nearest' })
}

async function submit() {
  if (state.value === 'invalid') {
    checks.reveal()
    // The messages show, and the panel of the first is open.
    await nextTick()
    if (formRoot.value) focusFirstInvalid(formRoot.value.$el as HTMLElement)
    return
  }
  // Enter in a field comes here without Save.
  if (state.value !== 'ready') return
  submitted.value = true
  markSubmitted()
  // Blocking the form takes the focus from the field in which Enter was pressed.
  await keepFocus(() => props.form.save(hidden.value), focusFallback)
  if (props.form.pending || hasErrors.value) showFooter()
}

function applyAgain() {
  // The notice goes when this succeeds, and its button with it.
  void keepFocus(() => props.form.apply(), focusFallback)
}
</script>

<template>
  <!-- Vuetify only shows the messages (`useFormChecks`): Save goes by our checks, not v-form's. -->
  <v-form
    ref="formRoot"
    :readonly="isBlocked"
    @submit.prevent="submit"
  >
    <span
      class="d-sr-only"
      role="status"
      >{{ form.loading ? $t('common.loading') : form.saving ? $t('common.saving') : '' }}</span
    >
    <LoadErrorNotice
      ref="loadNotice"
      :error="form.loadError"
    >
      <!-- While loading or saving: the cards fade in place and keep the keyboard out. -->
      <AsyncStateFeedback
        :loading="form.loading"
        :has-data="values !== null"
        :busy="form.saving"
      >
        <template #placeholder>
          <PlaceholderCard fields />
        </template>
        <slot
          v-if="values"
          :form="values"
          :options="form.options as Options"
          :errors="errors"
          :required="required"
          :valid="valid"
          :bind="bind"
        />
      </AsyncStateFeedback>
    </LoadErrorNotice>

    <div ref="footer">
      <v-alert
        v-if="hasErrors && !form.loadError"
        color="error"
        class="mb-3"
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
            <a
              class="font-weight-bold"
              :href="`#${id}`"
              @click.prevent="focusField(id)"
              >{{ labelOf(field) }}</a
            >
            <div>{{ message }}</div>
          </li>
        </ul>
      </v-alert>

      <!-- FIXME - if the firewall rejected the Apply, will it accept it if the data is resubmitted? is this logic adopted from
         the upstream code? if not, remove
         
         -->
      <!-- A live region that is there before the notice, which is the one place
           that tells a failed apply (as in ActionError). -->
      <div role="alert">
        <v-alert
          v-if="form.pending"
          color="warning"
          role="none"
          class="mb-3"
        >
          <p class="font-weight-semibold mb-1">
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
          <v-btn
            color="primary"
            variant="flat"
            size="small"
            :loading="form.applying && !form.saving"
            :disabled="(form.applying && !form.saving) || form.saving"
            @click="applyAgain"
          >
            {{ $t('settings.common.not_applied.apply') }}
          </v-btn>
        </v-alert>
      </div>

      <div
        v-show="!form.loadError"
        ref="saveRow"
        class="d-flex justify-end mb-3"
      >
        <SaveButton
          ref="saveButton"
          :state="state"
          :hint="sample ? $t('app.sample.save_hint') : undefined"
          :label="submitLabel"
        />
      </div>
    </div>
  </v-form>
</template>
