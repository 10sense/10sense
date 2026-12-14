import 'i18next'
import type en from './locales/app/en.json'

// Makes translation keys type-checked against the English catalog. i18next
// infers parameters only from `{{x}}`, so ICU parameters are not checked here;
// catalog.spec.ts checks syntax and the component tests check rendered output.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'app'
    resources: { app: typeof en }
  }
}
