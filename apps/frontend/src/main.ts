import 'vuetify/styles'
import 'vue-toastification/dist/index.css'
import '@/css/data-colors.css'
import '@/css/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import createVuetify from '@/plugins/vuetify'

import App from './App.vue'
import router from './router'
import { registerToast } from '@/lib/toast'
import { appUseI18n, setLanguage } from '@shared/i18n'

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.use(createVuetify())
registerToast(app)
appUseI18n(app)
void setLanguage('en')
app.mount('#app')
