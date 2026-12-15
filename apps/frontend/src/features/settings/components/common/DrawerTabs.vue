<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { BAlert, BLink, BTab, BTabs } from 'bootstrap-vue-next'
import { focusField } from '@/features/app/composables/focusField'

/**
 * The cards of a drawer on tabs: one slot per tab, named by the tab's id.
 * Above the tabs, an error summary names the tab of each rejected field and
 * links to the field, since the field may be on a tab that is not shown.
 *
 * Inside a `DetailForm`, pass `errors` here and `:errors="{}"` to the form:
 * this summary then replaces the form's own. The form keeps showing a save
 * error that belongs to no field. Put the tabs first in the form: when a save
 * fails, the form scrolls to its top, and so to this summary.
 *
 * bootstrap-vue-next 1.5.0 bugs: BTabs' arrow keys stop at the first and last
 * tab instead of wrapping around, as the ARIA tabs pattern asks, and its
 * tablist cannot be given a name.
 */
const props = defineProps<{
  /** A field's element has the id `<idPrefix>-<field>`. */
  idPrefix: string
  /** `fields` are the model fields on the tab, as they are named in `errors`. */
  tabs: readonly { id: string; title: string; fields: readonly string[] }[]
  /** Field messages currently shown (see useFieldErrors). */
  errors: Record<string, string>
  fieldLabel: (field: string) => string
}>()
defineSlots<Record<string, () => unknown>>()

/** The panel id of the open tab; BTabs opens the first. */
const open = ref<string>()
const panelId = (tab: string) => `${props.idPrefix}-tab-${tab}`
const fieldId = (field: string) => `${props.idPrefix}-${field}`

/** In the order of the fields on the tabs. */
const tabErrors = computed(() =>
  props.tabs.flatMap((tab) =>
    tab.fields
      .filter((field) => props.errors[field])
      .map((field) => ({ tab, field, message: props.errors[field] }))
  )
)
/** Errors of fields that are on no tab, so there is nothing to link to. */
const otherErrors = computed(() => {
  const placed = new Set(props.tabs.flatMap((tab) => tab.fields))
  return Object.entries(props.errors).filter(([field, message]) => message && !placed.has(field))
})

async function goToField(tab: string, field: string) {
  open.value = panelId(tab)
  // A field on a hidden tab cannot take focus.
  await nextTick()
  focusField(fieldId(field))
}
</script>

<template>
  <!-- bootstrap-vue-next 1.5.0 bug: BAlert always sets tabindex="0" (an extra tab stop on a non-interactive element). -->
  <!--
    bootstrap-vue-next 1.5.0 bug: a BAlert that is shown by turning model-value true gets its
    role and aria-live a frame after its content (useShowHide sets showRef in requestAnimationFrame),
    so the alert may not be announced. Mounted with model-value already true, it has them at once.
  -->
  <BAlert
    v-if="tabErrors.length + otherErrors.length > 0"
    :model-value="true"
    variant="danger"
  >
    <p class="mb-2">{{ $t('app.detail_form.rejected') }}</p>
    <ul class="mb-0 ps-3">
      <li
        v-for="{ tab, field, message } in tabErrors"
        :key="field"
      >
        <BLink
          class="alert-link"
          :href="`#${fieldId(field)}`"
          @click.prevent="goToField(tab.id, field)"
        >
          {{
            $t('settings.common.drawer_tabs.error_link', {
              tab: tab.title,
              field: fieldLabel(field),
            })
          }}
        </BLink>
        <div>{{ message }}</div>
      </li>
      <li
        v-for="[field, message] in otherErrors"
        :key="field"
      >
        {{ message }}
      </li>
    </ul>
  </BAlert>
  <BTabs
    v-model="open"
    nav-class="mb-3"
  >
    <BTab
      v-for="tab in tabs"
      :id="panelId(tab.id)"
      :key="tab.id"
      :title="tab.title"
    >
      <slot :name="tab.id" />
    </BTab>
  </BTabs>
</template>
