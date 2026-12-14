import { beforeEach } from 'vitest'
import { config } from '@vue/test-utils'
import I18NextVue from 'i18next-vue'
import { i18nVueOptions } from '@shared/i18n'

config.global.plugins = [[I18NextVue, i18nVueOptions]]

// Persisted state (e.g. apply-pending flags) must not leak between tests.
beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})
