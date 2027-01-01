import { createApp } from 'vue'
import App from './App.vue'
import router from './router/index.js'
import { installScrollIsolation } from './composables/scrollIsolation.js'
import './styles/main.css'

installScrollIsolation()

createApp(App).use(router).mount('#app')
