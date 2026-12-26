<script setup lang="ts" generic="D extends object">
import { computed, useTemplateRef, watch, type ComponentPublicInstance } from 'vue'
import { useMessage } from '@/lib/useMessage'
import RouteDrawer from './RouteDrawer.vue'
import LoadError from './LoadError.vue'
import PlaceholderCard from './PlaceholderCard.vue'
import SaveButton from './SaveButton.vue'
import StateNotice from './StateNotice.vue'
import type { DrawerEditor } from './editorDrawer'

/**
 * Drawer scaffolding for a create/edit record: loading state, why there is
 * nothing to edit, save error (a live region), the form (default slot, given
 * `detail`) and a Cancel/Save footer. A failed load says so in place of the
 * form, with Retry when `retry` is given (`LoadError`), as on the pages. Emits
 * `submit` for the parent to validate and save, but not while the editor saves.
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
    /** Disables Save while the form is not ready to be saved. */
    saveDisabled?: boolean
    /** Why Save is disabled, in a popover on it. */
    saveHint?: string
    /** The form has no edits: Save has nothing to save. */
    clean?: boolean
    /**
     * The firewall is checking the form's last edit: Save says so and waits. Also
     * when `saveDisabled`, which is about the answer before.
     */
    verifying?: boolean
    /** Save's text when the form does more than save, e.g. "Start capture"; with `busyLabel`. */
    submitLabel?: string
    /** Save's text while the editor saves. */
    busyLabel?: string
    /**
     * The record cannot be changed: Close instead of Cancel and Save. The caller
     * shows its values as text or disables the fields.
     */
    readOnly?: boolean
    /** While the record loads: a placeholder card; false for the word "Loading…" instead. */
    skeleton?: boolean
    /** Loads the record again after a failed load: a Retry button with the error. */
    retry?: () => unknown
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
  { ready: true, skeleton: true }
)
const emit = defineEmits<{ submit: [] }>()
const { render } = useMessage()

defineSlots<{
  default(props: { detail: D }): unknown
  /** Footer buttons between Cancel and Save. */
  actions?(): unknown
}>()

const form = useTemplateRef<ComponentPublicInstance>('form')
/**
 * To the top of the form, where the save error is. At the very top, the error
 * appearing later does not move out of view. Focus stays on Save.
 */
function showSaveError() {
  const el = form.value?.$el as HTMLElement | undefined
  // jsdom has no scrollIntoView.
  el?.scrollIntoView?.({ block: 'start' })
}

watch(
  () => props.editor.saving,
  (saving) => {
    if (!saving && props.editor.saveError) showSaveError()
  },
  { flush: 'post' }
)

/** Nothing to save; a button that does more than save (`submitLabel`) always has something to do. */
const isClean = computed(() => props.clean && props.submitLabel === undefined)

// Save can be pressed while it does not save, and Enter submits a form without Save.
function submit() {
  if (props.readOnly || props.editor.saving || isClean.value || props.verifying) return
  if (props.saveDisabled) return
  emit('submit')
}
</script>

<template>
  <RouteDrawer
    :title="title"
    :close-to="closeTo"
    :saving="editor.saving"
  >
    <LoadError
      :error="editor.loadError"
      :retry="retry"
    />
    <!-- The placeholder says nothing: this does, and is there before the record loads. -->
    <span
      class="d-sr-only"
      role="status"
      >{{ editor.loading ? $t('common.loading') : '' }}</span
    >
    <PlaceholderCard v-if="editor.loading && skeleton" />
    <p
      v-else-if="editor.loading"
      class="text-medium-emphasis"
      aria-hidden="true"
    >
      {{ $t('common.loading') }}
    </p>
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
        v-if="editor.detail"
        name="actions"
      />
      <!-- A button that does more than save (`submitLabel`) is not held by a form without edits. -->
      <SaveButton
        v-if="editor.detail && !readOnly"
        :form="formId"
        :busy="editor.saving"
        :disabled="saveDisabled && !verifying"
        :hint="saveHint"
        :clean="isClean"
        :verifying="verifying"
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
