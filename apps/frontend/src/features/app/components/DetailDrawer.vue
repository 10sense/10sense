<script setup lang="ts">
import { onBeforeUnmount, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { BOffcanvas } from 'bootstrap-vue-next'
import PlaceholderCard from './PlaceholderCard.vue'

/**
 * Tier D frame: a non-modal BOffcanvas on the right, over the list area.
 *
 * The route owns the open state: the drawer opens when a create/edit route
 * mounts it, and closing it navigates to `closeTo`. Closing (×, Escape,
 * Cancel) discards unsaved edits without asking. Presentational only; the
 * feature view supplies the fields and the footer buttons.
 *
 * However the drawer closes, the focus in it goes back to what opened it, or to
 * the page's heading.
 */
const props = defineProps<{
  title: string
  /** Route to go back to when the drawer closes (the list). */
  closeTo: string
  /** What it shows is not there yet: a placeholder card instead of its content. */
  loading?: boolean
}>()

const route = useRoute()
const router = useRouter()
const id = useId()
const open = ref(false)

/** What opened the drawer; the body when that was its URL. */
let trigger: Element | null = null
let hadFocus = false

onMounted(() => {
  trigger = document.activeElement
  open.value = true
})

const isInDrawer = (el: Element) => document.getElementById(id)?.contains(el) ?? false

// The drawer stays mounted when another row opens its own record in it.
watch(
  () => route.path,
  () => {
    const focused = document.activeElement
    if (focused && focused !== document.body && !isInDrawer(focused)) trigger = focused
  }
)

// The focus may already be on the body, when the element that had it was
// disabled or hidden.
onBeforeUnmount(() => {
  const focused = document.activeElement
  hadFocus = !focused || focused === document.body || isInDrawer(focused)
})

// Everything the navigation changes on the page has been changed by now.
onUnmounted(() => {
  // The user may have moved it elsewhere: the drawer does not trap it.
  if (hadFocus) restoreFocus()
})

function restoreFocus() {
  const main = document.querySelector('main')
  for (const target of [trigger, main?.querySelector('h1'), main]) {
    if (!(target instanceof HTMLElement) || target === document.body) continue
    target.focus()
    // It does not take the focus when it is gone, disabled or not focusable.
    if (document.activeElement === target) return
  }
}

// Closing is a navigation: leaving the create/edit route unmounts the drawer.
// This runs on `hide` rather than `hidden`, so it doesn't wait on the CSS
// transition.
async function close() {
  await router.push(props.closeTo)
}

defineExpose({ close })
</script>

<template>
  <BOffcanvas
    :id="id"
    v-model="open"
    placement="end"
    width="420px"
    no-backdrop
    body-scrolling
    no-trap
    class="detail-drawer"
    :title="title"
    :header-close-label="$t('common.close')"
    @hide="close"
  >
    <PlaceholderCard v-if="loading" />
    <slot v-else />
    <template #footer>
      <div class="d-flex justify-content-end gap-2 p-3 border-top">
        <slot
          name="footer"
          :close="close"
        />
      </div>
    </template>
  </BOffcanvas>
</template>
