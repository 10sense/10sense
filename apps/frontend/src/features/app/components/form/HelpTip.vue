<script setup lang="ts">
import { ref } from 'vue'
import { mdiInformationVariant } from '@mdi/js'

/**
 * (i) button next to a field label. Its help shows in an interactive tooltip on
 * hover (after a moment, so a pointer passing over doesn't flash it), keyboard
 * focus or tap; closing waits, so the pointer can move into it. The text also
 * stays in the DOM, hidden, under `id`, so the field can point to it with
 * aria-describedby.
 *
 * Vuetify keeps the closed tooltip in the page, as an empty role="tooltip";
 * it is hidden from screen readers until it opens.
 */
defineOptions({ inheritAttrs: false })
defineProps<{
  id: string
  /** The field's label, to name the button. */
  label: string
  text: string
  /** A link after the text, to read more. */
  link?: { href: string; text: string }
}>()

const open = ref(false)

// Escape closes the tip first, not the drawer around it (whose listener runs
// before the overlay's own on window).
function onEscape(event: KeyboardEvent) {
  if (!open.value) return
  event.stopPropagation()
  open.value = false
}
</script>

<template>
  <v-tooltip
    v-model="open"
    location="top"
    interactive
    open-on-click
    :open-delay="350"
    :close-delay="150"
    max-width="320"
    content-class="help-popover"
    :aria-hidden="open ? undefined : 'true'"
  >
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="{ ...activator, ...$attrs }"
        variant="text"
        class="help-tip"
        :aria-label="$t('app.help.label', { label })"
        :aria-expanded="open"
        @keydown.esc="onEscape"
      >
        <span class="help-tip-icon">
          <v-icon
            :icon="mdiInformationVariant"
            aria-hidden="true"
          />
        </span>
      </v-btn>
    </template>
    {{ text }}
    <div
      v-if="link"
      class="mt-1"
    >
      <a
        :href="link.href"
        target="_blank"
        rel="noopener noreferrer"
        >{{ link.text }}</a
      >
    </div>
  </v-tooltip>
  <span
    :id="id"
    class="d-sr-only"
    >{{ text }}</span
  >
</template>

<style scoped>
.help-tip.v-btn {
  /* Tap target; the drawn circle is smaller. */
  width: 1.5rem;
  min-width: 0;
  height: 1.5rem;
  padding: 0;
  border-radius: 50%;
  color: rgb(var(--v-theme-primary));
}
.help-tip-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1rem;
  height: 1rem;
  border: 1px solid currentColor;
  border-radius: 50%;
}
.help-tip-icon .v-icon {
  font-size: 0.75rem;
}
</style>

<style>
.help-popover {
  /* Help text may list one option per line. */
  white-space: pre-line;
}
.help-popover a {
  color: inherit;
}
</style>
