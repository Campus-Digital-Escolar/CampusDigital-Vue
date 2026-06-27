import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { SessionData } from '@/types/types'
import router from '@/router'
import { initEcho, disconnectEcho } from '@/echo'

export const useAuthStore = defineStore('auth', () => {
    const credentials = ref<SessionData | null>(
        JSON.parse(localStorage.getItem('useAuthStore') ?? 'null') as SessionData | null
    )

    // 2. Getters (Computed properties) para mantener la reactividad limpia
    const isAuthenticated = computed<boolean>(() => credentials.value !== null)
    const session = computed<SessionData | null>(() => credentials.value)

    // 3. Acciones (Funciones)
    function setCredentials(data: SessionData) {
        credentials.value = data
        localStorage.setItem('useAuthStore', JSON.stringify(data))

        // Inicializa la conexión de Laravel Echo al iniciar sesión
        initEcho()
    }

    function logout(): void {
        // Desconecta los canales de WebSockets para evitar fugas de memoria o seguridad
        disconnectEcho()

        credentials.value = null
        localStorage.removeItem('useAuthStore')
        router.push('/login')
    }

    return {
        credentials,
        isAuthenticated,
        session,
        setCredentials,
        logout
    }
})