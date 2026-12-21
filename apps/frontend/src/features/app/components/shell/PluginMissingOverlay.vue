<script setup lang="ts">
import { onScopeDispose, shallowRef } from 'vue'
import { mdiPuzzleRemove } from '@mdi/js'
import { bus } from '@/lib/bus'

/**
 * Covers the whole app once a plugin endpoint answered 404 (`plugin:missing`,
 * see lib/api): the os-10sense plugin is missing or out of date. Says how to
 * install it again from the firewall's console, and reloads on request; it
 * does not check by itself whether the plugin is back.
 *
 * A modal dialog like ConnectionLostOverlay: it keeps the focus and sits above
 * every other overlay, drawer and dialog, so nothing under it, where loads
 * failed, can be used. It closes only with the reload.
 */
const open = shallowRef(false)
const show = () => (open.value = true)
bus.on('plugin:missing', show)
onScopeDispose(() => bus.off('plugin:missing', show))

/** The install page of the plugin's pkg repository (10sense/pkg). */
const INSTALL_PAGE = 'https://10sense.github.io/pkg/'
/** As root, on a firewall that has the 10sense repository (see the install page). */
const COMMANDS = 'pkg update -f -r 10sense\npkg install -f os-10sense'

const reload = () => window.location.reload()
</script>

<template>
  <v-dialog
    :model-value="open"
    persistent
    no-click-animation
    :close-on-back="false"
    :z-index="3000"
    max-width="480"
    elevation="3"
    opacity="var(--v-scrim-opacity)"
  >
    <v-card border="thin warning opacity-100">
      <div role="alert">
        <v-card-item class="text-center pt-6">
          <v-icon
            :icon="mdiPuzzleRemove"
            color="warning"
            size="48"
          />
          <v-card-title
            tag="h2"
            class="text-wrap mt-5"
            >{{ $t('app.plugin_missing.title') }}</v-card-title
          >
        </v-card-item>
        <v-card-text>
          <p>{{ $t('app.plugin_missing.text') }}</p>
          <p class="mt-2">{{ $t('app.plugin_missing.steps') }}</p>
        </v-card-text>
      </div>
      <v-card-text class="pt-0">
        <pre
          class="text-body-small text-pre-wrap text-break bg-surface-light border rounded pa-2 mb-2"
        ><code>{{ COMMANDS }}</code></pre>
        <p>
          {{ $t('app.plugin_missing.first_install') }}
          <a
            :href="INSTALL_PAGE"
            target="_blank"
            rel="noopener"
            >{{ $t('app.plugin_missing.install_page') }}</a
          >
        </p>
      </v-card-text>
      <v-card-actions class="justify-end px-4 pb-4">
        <v-btn
          color="primary"
          variant="flat"
          @click="reload"
        >
          {{ $t('app.plugin_missing.reload') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
