<script setup lang="ts" generic="R">
import { computed, useTemplateRef } from 'vue'
import RouteDrawer from '../RouteDrawer.vue'
import DrawerFooter from '../DrawerFooter.vue'
import DeniedNotice from '../DeniedNotice.vue'
import PlaceholderCard from '../PlaceholderCard.vue'
import StateNotice from '../StateNotice.vue'

/**
 * The drawer of one record that is shown, not edited in a form: a row of a
 * list the page behind loads, or something fetched for the drawer. It decides
 * what shows while there is no record:
 *
 * - a placeholder until the source has loaded (or while `loading`),
 * - "not found" once it has, as the record went away or never was,
 * - that it could not be loaded when the load failed: the page behind says why.
 *
 * When the source was refused (`denied`), that in place of the record, also of one from before.
 *
 * The default slot has the record, never undefined. The footer is Close,
 * unless the `footer` slot gives its own.
 */
const props = defineProps<{
  title: string
  /** Route to go back to when the drawer closes (the list). */
  closeTo: string
  record: R | null | undefined
  /** The source has answered at least once: a record that is not in it is gone. */
  loaded: boolean
  /** The source did not load: the drawer says that the record could not be loaded, the page behind why. */
  failed?: boolean
  /** The source was refused, for a missing privilege. */
  denied?: boolean
  /** Without a record, a load that is running may still bring it. */
  loading?: boolean
  /** In place of "This entry was not found.", e.g. that a lease has expired. */
  goneText?: string
}>()
defineSlots<{
  default(props: { record: R }): unknown
  footer?(props: { close: () => Promise<void> }): unknown
}>()

const state = computed(() => {
  if (props.denied) return 'denied'
  if (props.record != null) return 'found'
  if (props.loading || (!props.loaded && !props.failed)) return 'loading'
  return props.loaded ? 'gone' : 'failed'
})

const drawer = useTemplateRef('drawer')
defineExpose({ close: () => drawer.value?.close() })
</script>

<template>
  <RouteDrawer
    ref="drawer"
    :title="title"
    :close-to="closeTo"
  >
    <!-- The placeholder says nothing: this does, and stays for when the record is there. -->
    <span
      class="d-sr-only"
      role="status"
      >{{ state === 'loading' ? $t('common.loading') : '' }}</span
    >
    <DeniedNotice v-if="state === 'denied'" />
    <PlaceholderCard v-else-if="state === 'loading'" />
    <slot
      v-else-if="record != null"
      :record="record"
    />
    <StateNotice
      v-else-if="state === 'gone'"
      state="empty"
      :message="goneText ?? $t('settings.common.drawer.not_found')"
    />
    <StateNotice
      v-else
      state="error"
      :message="$t('settings.common.drawer.load_failed')"
    />
    <template #footer="{ close }">
      <slot
        name="footer"
        :close="close"
      >
        <DrawerFooter @close="close" />
      </slot>
    </template>
  </RouteDrawer>
</template>
