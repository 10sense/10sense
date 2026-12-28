<script setup lang="ts" generic="D extends object">
import { computed, nextTick, useTemplateRef, watch, type ComponentPublicInstance } from 'vue'
import { useMessage } from '@/lib/useMessage'
import { focusFirstInvalid } from '../composables/focusField'
import { useFormContext } from '../composables/useFormChecks'
import RouteDrawer from './RouteDrawer.vue'
import LoadErrorNotice from './LoadErrorNotice.vue'
import PlaceholderCard from './PlaceholderCard.vue'
import SaveButton from './SaveButton.vue'
import StateNotice from './StateNotice.vue'
import type { DrawerEditor } from './editorDrawer'
import { saveState, type SaveFlags } from './saveState'

/**
 * Drawer scaffolding for a create/edit record: loading state, why there is
 * nothing to edit, save error (a live region), the form (default slot, given
 * `detail`) and a Cancel/Save footer. Why a record did not load shows in place of
 * the form (`editor.loadError`). Emits `submit` for the parent to validate and
 * save, but not while the editor saves. While a check fails, it shows every
 * message and goes to the first field with one instead.
 *
 * The save error, if any, shows above the form; it may be out of view when the
 * user saves, so a failed save scrolls to it. Field messages show at their fields.
 */
const props = withDefaults(
  defineProps<{
    title: string
    closeTo: string
    formId: string
    editor: DrawerEditor<D>
    /** What the form knows about its Save (`saveState`); the drawer adds `busy` from its editor. */
    save?: Omit<SaveFlags, 'busy'>
    /** Why Save is `blocked`, in a tooltip on it. */
    saveHint?: string
    /** Save has something to do without edits too, e.g. it starts a job: the form is never `clean`. */
    savesUnchanged?: boolean
    /** Save's text when the form does more than save, e.g. "Start capture"; with `busyLabel`. */
    submitLabel?: string
    /** Save's text while the editor saves. */
    busyLabel?: string
    /**
     * The record cannot be changed: Close instead of Cancel and Save. The caller
     * shows its values as text or disables the fields.
     */
    readOnly?: boolean
    /**
     * Why there is nothing to edit, shown in place of the form: the record is
     * gone, or cannot be edited here. Not a failure: see `editor.loadError`.
     */
    unavailable?: string
    /**
     * The fields can show: false while the caller has no values for them yet,
     * e.g. for a moment after the record has loaded, before its draft is copied.
     */
    ready?: boolean
  }>(),
  { ready: true }
)
const emit = defineEmits<{ submit: [] }>()
const { render } = useMessage()
/** The checks of the caller's form (`useFormChecks`). */
const checks = useFormContext()

defineSlots<{
  default(props: { detail: D }): unknown
  /** Footer buttons between Cancel and Save. */
  actions?(): unknown
}>()

const form = useTemplateRef<ComponentPublicInstance>('form')
const formElement = () => form.value?.$el as HTMLElement | undefined
/**
 * To the top of the form, where the save error is. At the very top, the error
 * appearing later does not move out of view. Focus stays on Save.
 */
function showSaveError() {
  // jsdom has no scrollIntoView.
  formElement()?.scrollIntoView?.({ block: 'start' })
}

watch(
  () => props.editor.saving,
  (saving) => {
    if (!saving && props.editor.saveError) showSaveError()
  },
  { flush: 'post' }
)

const state = computed(() =>
  saveState({
    ...props.save,
    busy: props.editor.saving,
    clean: props.save?.clean && !props.savesUnchanged,
  })
)

// Save can be pressed while it does not save, and Enter submits a form without Save.
async function submit() {
  if (props.readOnly) return
  if (state.value === 'ready') return emit('submit')
  if (state.value !== 'invalid') return
  checks?.reveal()
  // The messages show, and the panel and the tab of the first are open.
  await nextTick()
  const el = formElement()
  if (el) focusFirstInvalid(el)
}
</script>

<template>
  <RouteDrawer
    :title="title"
    :close-to="closeTo"
    :saving="editor.saving"
  >
    <!-- The placeholder says nothing: this does, and is there before the record loads. -->
    <span
      class="d-sr-only"
      role="status"
      >{{ editor.loading ? $t('common.loading') : '' }}</span
    >
    <LoadErrorNotice
      v-if="editor.loadError"
      :error="editor.loadError"
    />
    <PlaceholderCard v-else-if="editor.loading" />
    <StateNotice
      v-else-if="unavailable"
      state="empty"
      :message="unavailable"
    />
    <v-form
      v-else-if="editor.detail"
      :id="formId"
      ref="form"
      class="form-drawer-form"
      :readonly="editor.saving"
      @submit.prevent="submit"
    >
      <v-alert
        v-if="editor.saveError"
        color="error"
        class="mb-3"
      >
        <p class="mb-0">
          {{ render(editor.saveError) }}
        </p>
      </v-alert>
      <slot
        v-if="ready"
        :detail="editor.detail as D"
      />
    </v-form>

    <template #footer="{ cancel }">
      <v-btn
        color="secondary"
        variant="plain"
        :disabled="editor.saving"
        @click="cancel"
      >
        {{ readOnly ? $t('common.close') : $t('common.cancel') }}
      </v-btn>
      <slot
        v-if="editor.detail && !editor.loadError"
        name="actions"
      />
      <SaveButton
        v-if="editor.detail && !editor.loadError && !readOnly"
        :form="formId"
        :state="state"
        :hint="saveHint"
        :label="editor.saving ? (busyLabel ?? $t('common.saving')) : submitLabel"
      />
    </template>
  </RouteDrawer>
</template>

<style scoped>
.form-drawer-form {
  /* CSS kept: Vuetify has no scroll-margin utility. The drawer's padding, so
     that it scrolls all the way up. */
  scroll-margin-top: 1rem;
}
</style>
