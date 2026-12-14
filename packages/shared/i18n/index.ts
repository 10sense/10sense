import type { App } from 'vue'
import i18next from 'i18next'
import ICU from 'i18next-icu'
import I18NextVue from 'i18next-vue'
import en from './locales/app/en.json'
import { normalizeLocale } from './locales'

void i18next.use(ICU).init({
  lng: 'en',
  fallbackLng: 'en',
  ns: ['app'],
  defaultNS: 'app',
  initAsync: false,
  resources: { en: { app: en } },
  // An empty translation falls back to English instead of rendering nothing.
  returnEmptyString: false,
  // Vue already escapes interpolated text.
  interpolation: { escapeValue: false },
})

export { i18next }

/** Switches language and keeps `<html lang>`/`dir` in step (WCAG 3.1.1). */
export async function setLanguage(tag: string) {
  const lang = normalizeLocale(tag)
  await i18next.changeLanguage(lang)
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang
    document.documentElement.dir = i18next.dir(lang)
  }
}

/**
 * Slots of rich-text messages (`<i18next>`) are written `[[name]]`, so they
 * are not ICU arguments (`{name}`), which i18next-icu would try to format.
 * i18next-vue puts the delimiters into a RegExp unescaped, so they are given
 * regex-escaped here.
 */
export const i18nVueOptions = { i18next, slotStart: '\\[\\[', slotEnd: '\\]\\]' }

export function appUseI18n(app: App) {
  app.use(I18NextVue, i18nVueOptions)
}
