<script setup lang="ts">
import { computed, useId } from 'vue'
import { BPopover, BSpinner } from 'bootstrap-vue-next'
import { useMessage } from '@/lib/useMessage'
import { isAddressablePackageName } from '../../stores/updates/packageName'
import { usePackageDetailsStore } from '../../stores/updates/packageDetails'

/**
 * A package name that shows the package's details in a popover on hover, on
 * focus and on a tap (which focuses the button). The details are read when it
 * first opens. A name the firewall cannot address is plain text.
 */
const props = defineProps<{ name: string }>()

const { render } = useMessage()
const details = usePackageDetailsStore()
const id = useId()

const isAddressable = computed(() => isAddressablePackageName(props.name))
const entry = computed(() => details.get(props.name))
</script>

<template>
  <template v-if="isAddressable">
    <button
      :id="id"
      type="button"
      class="btn btn-link p-0 border-0 align-baseline text-body text-start text-break package-name"
    >
      {{ name }}
    </button>
    <BPopover
      :target="id"
      hover
      focus
      lazy
      placement="left"
      :title="name"
      body-class="package-details"
      @show="details.load(name)"
    >
      <p
        v-if="entry?.error"
        class="mb-0 text-danger-emphasis"
      >
        {{ render(entry.error) }}
      </p>
      <p
        v-else-if="entry?.hasNone"
        class="mb-0"
      >
        {{ $t('settings.updates.status.detail.details.none') }}
      </p>
      <!-- The repository's text: shown as text, nothing else. -->
      <p
        v-else-if="entry?.text"
        class="mb-0 details-text"
      >
        {{ entry.text }}
      </p>
      <p
        v-else
        class="mb-0"
      >
        <BSpinner
          small
          class="me-2"
          aria-hidden="true"
        />{{ $t('common.loading') }}
      </p>
    </BPopover>
  </template>
  <template v-else>{{ name }}</template>
</template>

<style scoped>
.package-name {
  text-decoration: underline dotted;
  text-underline-offset: 0.2em;
}
.details-text {
  white-space: pre-line;
}
</style>

<style>
/* Teleported out of the component: not reachable by scoped styles. */
.package-details {
  max-height: 16rem;
  overflow-y: auto;
}
</style>
