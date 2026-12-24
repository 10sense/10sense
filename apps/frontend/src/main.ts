// First: it must run before any module that creates a zod schema.
import '@/lib/zodConfig'
import 'vuetify/styles'
import '@/css/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import createVuetify from '@/plugins/vuetify'

import App from './App.vue'
import router from './router'
import { registerActionFailures } from '@/features/app/actionFailures'
import { registerToast } from '@/lib/toast'
import { appUseI18n, setLanguage } from '@shared/i18n'

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.use(createVuetify())
registerToast()
registerActionFailures()
appUseI18n(app)
void setLanguage('en')
app.mount('#app')
