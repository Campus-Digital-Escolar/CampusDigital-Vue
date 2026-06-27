import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import DashboardLayout from '@/layouts/DashboardLayout.vue'
import DashboardView from '@/views/DashboardView.vue'
import LoginView from "@/views/LoginView.vue";

const routes: any = [
    {
        path: '/',
        redirect: '/login'
    },

    {
        path: '/login',
        name: 'Login',
        component: LoginView,
        meta: { title: 'Iniciar Sesión' }
    },


    // ==========================================
    // RUTAS DEL ADMINISTRADOR
    // ==========================================
    {
        path: '/admin/dashboard',
        component: DashboardLayout,
        meta: { requiresAuth: true, role: 'Administrator' },
        children: [
            {
                path: '',
                name: 'AdminDashboard',
                component: DashboardView,
                meta: { title: 'Panel Institucional' }
            },

            // --- Marcadores de posición (vistas hijas) para cuando hagas clic en las tarjetas ---
            {
                path: 'honor-roll',
                name: 'honor-roll',
                meta: { title: 'Cuadro de Honor' }
            },
            {
                path: 'sports',
                name: 'sports',
                meta: { title: 'Deportes' }
            },
            {
                path: 'posts',
                name: 'posts',
                meta: { title: 'Publicaciones del Muro' }
            },
            {
                path: 'official-comunications',
                name: 'official-comunications',
                meta: { title: 'Comunicados Oficiales' }
            },
            {
                path: 'galleries',
                name: 'galleries',
                meta: { title: 'Galería Multimedia' }
            },
            {
                path: 'events',
                name: 'events',
                meta: { title: 'Próximos Eventos' }
            },
            {
                path: 'school-calendar',
                name: 'school-calendar',
                meta: { title: 'Calendario Escolar' }
            },
            {
                path: 'internal-comunications',
                name: 'internal-comunications',
                meta: { title: 'Comunicaciones Internas' }
            },
            {
                path: 'live-matches',
                name: 'live-matches',
                meta: { title: 'Partidos en Vivo' }
            },
            {
                path: 'tasks',
                name: 'tasks',
                meta: { title: 'Tareas' }
            }
        ]
    },

    // ==========================================
    // RUTAS DEL DOCENTE
    // ==========================================
    {
        path: '/teacher/dashboard',
        component: DashboardLayout,
        meta: { requiresAuth: true, role: 'Docente' },
        children: [
            {
                path: '',
                name: 'TeacherDashboard',
                component: DashboardView,
                meta: { title: 'Panel del Docente' }
            },
            {
                path: 'qualifications',
                name: 'teacher-qualifications',
                meta: { title: 'Captura de Calificaciones' }
            },
            {
                path: 'internal-comunications',
                name: 'teacher-comunications',
                meta: { title: 'Mensajes Internos' }
            }
        ]
    },

    // ==========================================
    // RUTAS DEL PADRE DE FAMILIA
    // ==========================================
    {
        path: '/parent/dashboard',
        component: DashboardLayout,
        meta: { requiresAuth: true, role: 'Padre_de_familia' },
        children: [
            {
                path: '',
                name: 'ParentDashboard',
                component: DashboardView,
                meta: { title: 'Panel de Control Familiar' }
            },
            {
                path: 'report-cards',
                name: 'parent-reports',
                meta: { title: 'Boletas de Calificaciones' }
            },
        ]
    },

    // ==========================================
    // RUTAS DEL ESTUDIANTE
    // ==========================================
    {
        path: '/student/dashboard',
        component: DashboardLayout,
        meta: { requiresAuth: true, role: 'Estudiante' },
        children: [
            {
                path: '',
                name: 'StudentDashboard',
                component: DashboardView,
                meta: { title: 'Mi Espacio Escolar' }
            },
        ]
    },

    // Captura de errores 404 (Ruta no encontrada)
    {
        path: '/:pathMatch(.*)*',
        name: 'NotFound',
        redirect: '/login' // O una vista de error personalizada
    }
]

const router = createRouter({
    history: createWebHistory(),
    routes,
    scrollBehavior() {
        return { top: 0 }
    }
})

// ==========================================
// GUARD DE NAVEGACIÓN (Control de accesos)
// ==========================================
router.beforeEach((to, from, next) => {
    const authStore = useAuthStore()
    const isAuthenticated = authStore.isAuthenticated
    const userRole = authStore.session?.user?.role?.name

    if (to.meta.title) {
        document.title = `${to.meta.title} | CampusDigital`
    } else {
        document.title = 'CampusDigital'
    }

    // 2. Redirigir si el usuario ya está autenticado e intenta ir al Login
    if (to.name === 'Login' && isAuthenticated && userRole) {
        const routeMap: Record<string, string> = {
            'Administrador': '/admin/dashboard',
            'Docente': '/teacher/dashboard',
            'Padre_de_familia': '/parent/dashboard',
            'Estudiante': '/student/dashboard'
        }
        const targetRoute = routeMap[userRole];
        if (targetRoute && to.path !== targetRoute) {
            return next(targetRoute)
        }
    }

    if (to.matched.some(record => record.meta.requiresAuth)) {
        if (!isAuthenticated) {
            return next({ name: 'Login' })
        }

        const requiredRole = to.matched.find(record => record.meta.role)?.meta.role
        if (requiredRole && requiredRole !== userRole) {
            // El rol no coincide (ej. un Docente intentando entrar a /admin/dashboard)
            const routeMap: Record<string, string> = {
                'Administrador': '/admin/dashboard',
                'Docente': '/teacher/dashboard',
                'Padre_de_familia': '/parent/dashboard',
                'Estudiante': '/student/dashboard'
            }
            const correctRoute = routeMap[userRole || ''] || '/login'

            if (to.path === correctRoute) {
                return next()
            } else {
                return next(correctRoute)
            }
        }
    }

    next()
})

export default router