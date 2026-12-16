import { shallowRef, ref, type Ref } from 'vue'
import { en } from 'vuetify/locale'
import type { LocaleInstance, LocaleMessages } from 'vuetify'
import { i18next } from '@shared/i18n'
import { keySegment } from '@shared/i18n/keys'

const PREFIX = '$vuetify.'

/** `$vuetify.dataFooter.pageText` → `vuetify.data_footer.page_text`, as the catalogue's keys are written. */
export const catalogueKey = (key: string) =>
  ['vuetify', ...key.slice(PREFIX.length).split('.').map(keySegment)].join('.')

/** Vuetify's English text for a key, which the catalogue doesn't have (yet). */
function english(key: string): string | undefined {
  let node: LocaleMessages | string | undefined = en
  for (const part of key.slice(PREFIX.length).split('.')) {
    node = typeof node === 'object' ? node[part] : undefined
  }
  return typeof node === 'string' ? node : undefined
}

/**
 * Vuetify's texts (`$vuetify.*`: the table footer, "no data", select all, the
 * date picker, …) from the app's catalogue, under `vuetify.*`. Vuetify passes
 * parameters by position, which ICU messages name `{0}`, `{1}`, …; a key the
 * catalogue doesn't have falls back to Vuetify's English.
 */
export function createI18nextAdapter(): LocaleInstance {
  const current = ref(i18next.language) as Ref<string>
  const fallback = ref('en') as Ref<string>
  i18next.on('languageChanged', (lang) => (current.value = lang))

  const t = (key: string, ...params: unknown[]): string => {
    // Reading `current` makes Vuetify's texts re-render on a language change.
    void current.value
    if (!key.startsWith(PREFIX)) return key.replace(/\{(\d+)\}/g, (_, i) => String(params[+i]))
    const own = catalogueKey(key)
    if (i18next.exists(own)) {
      // The keys are built at runtime, so they can't be checked against the catalogue's type.
      const translate = i18next.t as (key: string, options: object) => string
      return translate(own, Object.fromEntries(params.map((value, i) => [i, value])))
    }
    const text = english(key) ?? key
    return text.replace(/\{(\d+)\}/g, (_, i) => String(params[+i]))
  }
  const n = (value: number) => new Intl.NumberFormat(current.value).format(value)

  const instance: LocaleInstance = {
    name: 'i18next',
    current,
    fallback,
    messages: ref({}),
    decimalSeparator: shallowRef(n(0.1).includes(',') ? ',' : '.'),
    numericGroupSeparator: shallowRef(
      new Intl.NumberFormat(current.value).formatToParts(10000).find((p) => p.type === 'group')
        ?.value ?? ','
    ),
    t,
    n,
    // One language for the whole app: a component's own `locale` prop is not used.
    provide: () => instance,
  }
  return instance
}
