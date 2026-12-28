<script setup lang="ts">
import { computed, useId } from 'vue'
import { useTranslation } from 'i18next-vue'
import type { RouteLocationRaw } from 'vue-router'
import { mdiClose, mdiContentCopy, mdiTune } from '@mdi/js'
import type { Message } from '@shared/i18n/message'
import { pluginMode } from '@/lib/mode'
import { useMessage } from '@/lib/useMessage'
import type { ResourceError } from '../composables/useResource'
import { useTile } from '../widgets/tile'

/**
 * The frame of one dashboard widget: its title (a link to its page), its load
 * states and, while the dashboard is edited, the tile's own actions. The title
 * and the actions come from the tile the widget sits in. The frame fills its
 * tile, whose height is set in rows (rows.ts), and its content scrolls.
 */
const props = withDefaults(
  defineProps<{
    /** The widget's own load, or a feature store's slice (with the firewall's reason). */
    error?: ResourceError | Message[] | null
    loaded?: boolean
    /** Nothing loads until the dashboard is resumed (a stream does not open while it is paused). */
    paused?: boolean
    /** In place of the type's title, naming what this one shows (upstream's `updateTitle`). */
    title?: string
    /**
     * In place of the type's page, the page of what this one shows (the live
     * log's source); null for none. Shown only where the type's link would be.
     */
    link?: RouteLocationRaw | null
  }>(),
  { error: null, loaded: true, paused: false, title: undefined, link: undefined }
)
defineSlots<{ default(): unknown }>()

const {
  title: typeTitle,
  link: typeLink,
  linked,
  editing,
  locked,
  multiple,
  configurable,
  configure,
  duplicate,
  remove,
} = useTile()
const titleId = useId()
const title = computed(() => props.title || typeTitle.value)
const link = computed(() =>
  linked.value && props.link !== undefined ? props.link : typeLink.value
)

// In plugin mode there is no API key: the privilege is the signed-in user's.
const denied = pluginMode ? 'dashboard.errors.denied_user' : 'dashboard.errors.denied'

const { t } = useTranslation()
const { render } = useMessage()
const errorText = computed(() => {
  const { error } = props
  if (!error) return ''
  if (Array.isArray(error)) return render(error)
  return error === 'denied' ? t(denied) : t('dashboard.errors.load')
})
</script>

<template>
  <v-card
    tag="section"
    class="d-flex flex-column pa-4 h-100"
    :aria-labelledby="titleId"
  >
    <v-card-title class="d-flex align-center ga-1 pa-0 mb-2">
      <h2
        :id="titleId"
        class="text-title-medium ma-0 me-auto"
      >
        <v-btn
          v-if="link && !editing"
          :to="link"
          :text="title"
          variant="text"
          class="text-title-medium text-none"
        />
        <template v-else>{{ title }}</template>
      </h2>
      <template v-if="editing">
        <v-btn
          v-if="configurable"
          :icon="mdiTune"
          :aria-label="$t('dashboard.actions.options', { title })"
          variant="text"
          size="small"
          :disabled="locked"
          @click="configure"
        />
        <v-btn
          v-if="multiple"
          :icon="mdiContentCopy"
          :aria-label="$t('dashboard.actions.duplicate', { title })"
          variant="text"
          size="small"
          :disabled="locked"
          @click="duplicate"
        />
        <v-btn
          :icon="mdiClose"
          :aria-label="$t('dashboard.actions.remove', { title })"
          variant="text"
          size="small"
          :disabled="locked"
          @click="remove"
        />
      </template>
    </v-card-title>
    <!-- The tile is as high as its rows: what does not fit scrolls under the title. -->
    <v-card-text class="pa-0 overflow-y-auto">
      <v-alert
        :model-value="!!error"
        color="error"
        class="mb-3"
      >
        {{ errorText }}
      </v-alert>
      <!-- The placeholder says nothing: this does, and is there before the widget loads. -->
      <span
        class="d-sr-only"
        role="status"
        >{{ loaded || error || paused ? '' : $t('dashboard.loading') }}</span
      >
      <slot v-if="loaded" />
      <p
        v-else-if="paused && !error"
        class="text-medium-emphasis mb-0"
      >
        {{ $t('dashboard.paused') }}
      </p>
      <v-skeleton-loader
        v-else-if="!error"
        type="paragraph"
        color="transparent"
        aria-hidden="true"
      />
    </v-card-text>
  </v-card>
</template>
