import { createFetch } from '@vueuse/core'
import { useAuthStore } from '@/stores/authStore'

export const useApi = createFetch({
    baseUrl: 'https://api.sutando-user.me/api',
    options: {
        // Interceptor: Se ejecuta justo antes de cada petición
        async beforeFetch({ options }) {
            const authStore = useAuthStore()

            // Normaliza e inicializa los headers de forma segura
            const headers: Record<string, string> = {
                ...(options.headers as Record<string, string>),
                'Accept': 'application/json',
            }

            // Si el usuario está autenticado, inyecta el Token JWT/Sanctum
            if (authStore.credentials?.token) {
                headers['Authorization'] = `Bearer ${authStore.credentials.token}`
            }

            // Si no es un envío de archivos (FormData), especificamos JSON
            if (!(options.body instanceof FormData)) {
                headers['Content-Type'] = 'application/json'
            }

            options.headers = headers
            return { options }
        },

        // Interceptor: Manejo de errores global
        onFetchError(ctx) {
            const authStore = useAuthStore()

            // Si el backend responde 401 (Token inválido o expirado)
            if (ctx.response?.status === 401) {
                // Tu función logout() ya limpia el localStorage y redirige a /login automáticamente
                authStore.logout()
            }

            return ctx
        },
    },
    fetchOptions: {
        mode: 'cors',
    },
})