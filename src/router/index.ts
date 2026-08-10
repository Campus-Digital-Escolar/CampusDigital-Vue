import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import AppLayout from '@/layouts/AppLayout.vue'
import DashboardView from '@/views/MainView/DashboardView.vue'
import LoginView from "@/views/MainView/LoginView.vue";
import HonorRollView from "@/views/MainView/HonorRollView.vue";
import SportsView from "@/views/MainView/SportsView.vue";
import PostsView from "@/views/MainView/PostsView.vue";
import GalleriesView from "@/views/MainView/GalleriesView.vue";
import UpcomingEventsView from "@/views/MainView/UpcomingEventsView.vue";
import SchoolCalendarView from "@/views/MainView/SchoolCalendarView.vue";
import OfficialComunicationView from "@/views/MainView/OfficialComunicationView.vue";

// Componentes del Submenú (Gestión)
import StudentsManagementView from "@/views/Submenu/StudentsManagementView.vue";
import TeachersManagementView from "@/views/Submenu/TeachersManagementView.vue";
import ParentUsersManagementView from "@/views/Submenu/ParentUsersManagementView.vue";
import SportsManagementView from "@/views/Submenu/SportsManagementView.vue";
import UpcomingEventsManagementView from "@/views/Submenu/UpcomingEventsManagementView.vue";
import PostManagementView from "@/views/Submenu/PostManagementView.vue";
import GradesManagementView from "@/views/Submenu/GradesManagementView.vue";
import SchoolCalendarManagementView from "@/views/Submenu/SchoolCalendarManagementView.vue";
import UsersManagementView from "@/views/Submenu/UsersManagementView.vue";
import ForgotPasswordView from "@/views/MainView/ForgotPasswordView.vue";
import InternalComunicationView from "@/views/Submenu/InternalComunicationView.vue";
import OfficialComunicationManagementView from "@/views/Submenu/OfficialComunicationManagementView.vue";

const router = createRouter({
    history: createWebHistory(),
    routes: [
        {
            path: '/',
            redirect: { name: 'Login' }
        },
        {
            path: '/login',
            name: 'Login',
            component: LoginView,
            meta: { title: 'Iniciar Sesión', public: true }
        },
        {
            path: '/forgot-password',
            name: 'forgot-password',
            component: ForgotPasswordView,
            meta: { title: 'Olvidaste tu contraseña', public: true }
        },
        {
            path: '/dashboard',
            component: AppLayout,
            meta: { requiresAuth: true },
            children: [
                {
                    path: '',
                    name: 'Dashboard',
                    component: DashboardView,
                    meta: { title: 'Panel Institucional' }
                },
                {
                    path: 'honor-roll',
                    name: 'honor-roll',
                    component: HonorRollView,
                    meta: { title: 'Cuadro de Honor' }
                },
                {
                    path: 'sports',
                    name: 'sports',
                    component: SportsView,
                    meta: { title: 'Deportes' }
                },
                {
                    path: 'posts',
                    name: 'posts',
                    component: PostsView,
                    meta: { title: 'Valores' }
                },
                {
                    path: 'official-comunications',
                    name: 'official-comunications',
                    component: OfficialComunicationView,
                    meta: {title: 'Comunicados Oficiales'}
                },
                {
                    path: 'galleries',
                    name: 'galleries',
                    component: GalleriesView,
                    meta: {title: 'Galería Multimedia'}
                },
                {
                    path: 'upcoming-events',
                    name: 'upcoming-events',
                    component: UpcomingEventsView,
                    meta: {title: 'Próximos Eventos'}
                },
                {
                    path: 'school-calendar',
                    name: 'school-calendar',
                    component: SchoolCalendarView,
                    meta: {title: 'Calendario Escolar'}
                },

                // ==========================================
                // SUBMENU: RUTAS DE GESTIÓN (ADMIN Y DOCENTE)
                // ==========================================

                {
                    path: 'internal-comunications',
                    name: 'internal-comunications',
                    component: InternalComunicationView,
                    meta: { title: 'Comunicados Internos', roles: ['Administrador', 'Docente'] }
                },
                {
                    path: 'students-management',
                    name: 'students-management',
                    component: StudentsManagementView,
                    meta: { title: 'Gestión de Alumnado', roles: ['Administrador', 'Docente'] }
                },
                {
                    path: 'teachers-management',
                    name: 'teachers-management',
                    component: TeachersManagementView,
                    meta: { title: 'Gestión de Docentes', roles: ['Administrador', 'Docente'] }
                },
                {
                    path: 'parent-users-management',
                    name: 'parent-users-management',
                    component: ParentUsersManagementView,
                    meta: { title: 'Gestión de Usuarios Padres de Familia', roles: ['Administrador', 'Docente'] }
                },
                {
                    path: 'sports-management',
                    name: 'sports-management',
                    component: SportsManagementView,
                    meta: { title: 'Gestión de Deportes', roles: ['Administrador', 'Docente'] }
                },
                {
                    path: 'upcoming-events-management',
                    name: 'upcoming-events-management',
                    component: UpcomingEventsManagementView,
                    meta: { title: 'Gestión de Próximos Eventos', roles: ['Administrador', 'Docente'] }
                },
                {
                    path: 'post-management',
                    name: 'post-management',
                    component: PostManagementView,
                    meta: { title: 'Gestión de Publicaciones', roles: ['Administrador', 'Docente'] }
                },
                {
                    path: 'official-comunication-management',
                    name: 'official-comunication-management',
                    component: OfficialComunicationManagementView,
                    meta: { title: 'Gestión de Comunicados Oficiales', roles: ['Administrador', 'Docente'] }
                },
                {
                    path: 'grades-management',
                    name: 'grades-management',
                    component: GradesManagementView,
                    meta: { title: 'Gestión de Calificaciones', roles: ['Administrador', 'Docente'] }
                },
                {
                    path: 'school-calendar-management',
                    name: 'school-calendar-management',
                    component: SchoolCalendarManagementView,
                    meta: { title: 'Gestión de Calendario Escolar', roles: ['Administrador', 'Docente'] }
                },
                {
                    path: 'users-management',
                    name: 'users-management',
                    component: UsersManagementView,
                    meta: { title: 'Gestión de Usuarios del Colegio', roles: ['Administrador', 'Docente'] }
                },

                // ==========================================
                // SUBMENU: EXCLUSIVOS DE ADMINISTRADOR
                // ==========================================

                {
                    path: 'teachers-management',
                    name: 'teachers-management',
                    component: TeachersManagementView,
                    meta: { title: 'Gestión de Docentes', roles: ['Administrador'] }
                },
                {
                    path: 'users-management',
                    name: 'users-management',
                    component: UsersManagementView,
                    meta: { title: 'Gestión de Usuarios del Colegio', roles: ['Administrador']}
                },
            ]
        },

        // Captura de errores 404 (Ruta no encontrada)
        {
            path: '/:pathMatch(.*)*',
            name: 'NotFound',
            redirect: '/login'
        }
    ]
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

    if (to.name === 'Login' && isAuthenticated) {
        return next({ name: 'Dashboard' })
    }

    if (to.meta.public) return next()

    if (!authStore.isAuthenticated) {
        return next({ name: 'Login' })
    }

// 4. Control de Roles específico por ruta hija
    const allowedRoles = to.meta.roles as string[] | undefined

    if (allowedRoles && userRole) {
        // Si el rol del usuario no está incluido en la lista de roles permitidos para la ruta
        if (!allowedRoles.includes(userRole)) {
            return next({ name: 'Dashboard' })
        }
    }

    next()
})


export default router