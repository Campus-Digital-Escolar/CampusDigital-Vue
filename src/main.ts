import './assets/main.css'

import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import {createPinia} from "pinia";
import AppLayout from "@/layouts/AppLayout.vue";

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker
            .register('/firebase-messaging-sw.js')
            .then((registration) => {
                console.log('Service Worker de Firebase registrado con éxito:', registration.scope);
            })
            .catch((err) => {
                console.error('Fallo al registrar el Service Worker:', err);
            });
    })
}
