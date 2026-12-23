import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './assets/main.css'
import App from './App.vue'
import router from './router'
import i18n from '@/core/plugins/i18n'
import ApiService from '@/core/services/ApiService'
import { useConfigStore } from '@/stores/config'

const app = createApp(App)

const pinia = createPinia()
app.use(pinia)
app.use(router)
app.use(i18n)

// Boot API service before mounting
ApiService.init()

// Cancel in-flight GET requests on every route change
router.beforeEach(() => {
  ApiService.cancelRequests()
})

// Restore saved locale (sets document.dir + document.lang)
useConfigStore().init()

app.mount('#app')
