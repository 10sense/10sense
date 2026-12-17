import { beforeEach } from 'vitest'
import { config } from '@vue/test-utils'
import I18NextVue from 'i18next-vue'
import { createVuetify } from 'vuetify'
import { i18nVueOptions } from '@shared/i18n'
import { vuetifyOptions } from '@/plugins/vuetify'
import { layoutStubs } from './layoutStubs'
import { resetPendingChanges } from '@/features/app/composables/pendingChanges'

// jsdom lacks what Vuetify's layout and overlays measure with.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver
if (!window.visualViewport) {
  Object.defineProperty(window, 'visualViewport', {
    value: Object.assign(new EventTarget(), {
      width: 1280,
      height: 800,
      scale: 1,
      offsetLeft: 0,
      offsetTop: 0,
      pageLeft: 0,
      pageTop: 0,
    }),
  })
}

// The app's Vuetify, defaults included, in every mounted component.
config.global.plugins = [[I18NextVue, i18nVueOptions], createVuetify(vuetifyOptions())]
config.global.stubs = { ...layoutStubs }

// Persisted state (e.g. apply-pending flags) must not leak between tests.
beforeEach(() => {
  // Shared by every page: nothing pending from a test before.
  resetPendingChanges()
  localStorage.clear()
  sessionStorage.clear()
})
