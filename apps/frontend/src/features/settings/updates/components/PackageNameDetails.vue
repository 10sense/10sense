<script setup lang="ts">
import { computed } from 'vue'
import { useMessage } from '@/lib/useMessage'
import { isAddressablePackageName } from '../stores/packageName'
import { usePackageDetailsStore } from '../stores/packageDetails'

/**
 * A package name that shows the package's details in a menu card on hover, on
 * focus and on a tap (which focuses the button). The details are read when it
 * first opens. A name the firewall cannot address is plain text.
 */
const props = defineProps<{ name: string }>()

const { render } = useMessage()
const details = usePackageDetailsStore()

const isAddressable = computed(() => isAddressablePackageName(props.name))
const entry = computed(() => details.get(props.name))
</script>

<template>
  <template v-if="isAddressable">
    <v-menu
      open-on-hover
      open-on-focus
      :close-on-content-click="false"
      location="left"
      @update:model-value="$event && details.load(name)"
    >
      <template #activator="{ props: activator }">
        <!-- Not a menu: the details are text. -->
        <button
          v-bind="activator"
          aria-haspopup="false"
          type="button"
          class="bg-transparent pa-0 border-0 text-high-emphasis text-start text-break package-name"
        >
          {{ name }}
        </button>
      </template>
      <v-card
        :title="name"
        max-width="400"
      >
        <v-card-text class="package-details">
          <p
            v-if="entry?.error"
            class="mb-0 text-error"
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
            class="mb-0 text-pre-line"
          >
            {{ entry.text }}
          </p>
          <p
            v-else
            class="mb-0"
          >
            <v-spinner
              class="me-2"
              aria-hidden="true"
            />{{ $t('common.loading') }}
          </p>
        </v-card-text>
      </v-card>
    </v-menu>
  </template>
  <template v-else>{{ name }}</template>
</template>

<style scoped>
/* CSS kept: Vuetify has no dotted underline. It marks a name with details. */
.package-name {
  text-decoration: underline dotted;
  text-underline-offset: 0.2em;
}
/* CSS kept, as asked in review: a height belongs here, not in a prop. */
.package-details {
  max-height: 16rem;
  overflow-y: auto;
}
</style>
