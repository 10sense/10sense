<script setup lang="ts" generic="D extends object">
import { computed, useTemplateRef, watch, type ComponentPublicInstance } from 'vue'
import { BAlert, BButton } from 'bootstrap-vue-next'
import { useMessage } from '@/lib/useMessage'
import DetailDrawer from './DetailDrawer.vue'
import DisabledHint from './DisabledHint.vue'
import type { DetailFormEditor } from './detailForm'

/**
 * Drawer scaffolding for a create/edit record: loading state, load error,
 * save error (a live region), the form (default slot, given `detail`) and
 * a Cancel/Save footer. Emits `submit` for the parent to validate and save, but
 * not while the editor saves.
 *
 * The save error, if any, shows above the form; it may be out of view when the
 * user saves, so a failed save scrolls to it. Field messages show at their fields.
 */
const props = defineProps<{
  title: string
  closeTo: string
  formId: string
  editor: DetailFormEditor<D>
  /** Disables Save while the form is not ready to be saved. */
  saveDisabled?: boolean
  /** Why Save is disabled, in a popover on it. */
  saveHint?: string
  /**
   * The record cannot be changed: Close instead of Cancel and Save. The caller
   * shows its values as text or disables the fields.
   */
  readOnly?: boolean
  /** While the record loads: a placeholder card instead of "Loading…". */
  skeleton?: boolean
}>()
const emit = defineEmits<{ submit: [] }>()
const { render } = useMessage()

defineSlots<{
  default(props: { detail: D }): unknown
  /** Footer buttons between Cancel and Save. */
  actions?(): unknown
}>()

/** Not natively disabled while saving: that would lose the keyboard focus. */
const saveAttrs = computed(() =>
  props.editor.saving ? { 'aria-disabled': 'true' as const, class: 'disabled pe-auto' } : {}
)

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

// Save can be pressed while saving, and Enter submits a form without Save.
function submit() {
  if (props.readOnly || props.editor.saving) return
  emit('submit')
}
</script>

<template>
  <DetailDrawer
    :title="title"
    :close-to="closeTo"
    :loading="skeleton && editor.loading"
  >
    <p
      v-if="editor.loading"
      class="text-body-secondary"
      role="status"
    >
      {{ $t('common.loading') }}
    </p>
    <div
      v-else-if="editor.loadError"
      class="alert alert-danger"
      role="alert"
    >
      {{ render(editor.loadError) }}
    </div>
    <v-form
      v-else-if="editor.detail"
      :id="formId"
      ref="form"
      class="detail-form"
      :readonly="editor.saving"
      @submit.prevent="submit"
    >
      <!-- bootstrap-vue-next 1.5.0 bug: BAlert always sets tabindex="0" (an extra tab stop on a non-interactive element). -->
      <!--
        bootstrap-vue-next 1.5.0 bug: a BAlert that is shown by turning model-value true gets its
        role and aria-live a frame after its content (useShowHide sets showRef in requestAnimationFrame),
        so the alert may not be announced. Mounted with model-value already true, it has them at once.
      -->
      <BAlert
        v-if="editor.saveError"
        :model-value="true"
        variant="danger"
      >
        <p class="mb-0">
          {{ render(editor.saveError) }}
        </p>
      </BAlert>
      <slot :detail="editor.detail as D" />
    </v-form>

    <template #footer="{ close }">
      <BButton
        variant="outline-secondary"
        @click="close"
      >
        {{ readOnly ? $t('common.close') : $t('common.cancel') }}
      </BButton>
      <slot
        v-if="editor.detail"
        name="actions"
      />
      <DisabledHint
        v-if="editor.detail && !readOnly"
        :hint="saveDisabled ? saveHint : undefined"
      >
        <BButton
          type="submit"
          :form="formId"
          variant="primary"
          :disabled="saveDisabled"
          v-bind="saveAttrs"
        >
          {{ editor.saving ? $t('common.saving') : $t('common.save') }}
        </BButton>
      </DisabledHint>
    </template>
  </DetailDrawer>
</template>

<style scoped>
.detail-form {
  /* The drawer's padding, so that it scrolls all the way up. */
  scroll-margin-top: var(--bs-offcanvas-padding-y, 1rem);
}
</style>
