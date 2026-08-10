<script setup lang="ts">
import { ref, computed, onMounted, type Component } from 'vue';
import { useRouter, RouterView } from 'vue-router';
import { useAuthStore } from '@/stores/authStore';
import { messaging } from '@/firebase/config';
import { requestForToken } from '@/firebase/notificationService';
import { onMessage } from 'firebase/messaging';
import { useApi } from '@/composables/useApi';
import type { TeacherPermission, UserAccount } from '@/types/types';
import {
  LayoutDashboard, Calendar, Menu, LogOut, Users, Settings, Users2,
  FileText, GraduationCap, UserCheck, Trophy, Megaphone, Award, House,
  BookOpenCheck, School
} from 'lucide-vue-next';

interface MenuItem {
  label: string;
  icon: Component;
  target: string;
  visible: () => boolean;
}

const router = useRouter();
const authStore = useAuthStore();

const activePopupNotification = ref<{ title: string; body: string } | null>(null);
const isSidebarOpen = ref<boolean>(false);

// ── Recuperación del Rol del Usuario ────────────────────────────────────────
const currentUser = computed<UserAccount | null>(() => authStore.session?.user || null);

const userRole = computed<string>(() => {
  return currentUser.value?.role?.name || '';
});

// Comprobación de roles restringidos (Padres o Estudiantes)
const isRestrictedRole = computed<boolean>(() => {
  const role = userRole.value.toLowerCase();
  return role === 'padre de familia' || role === 'padre_de_familia' || role === 'estudiante';
});

// ── Comprobación Granular mediante TeacherPermission ───────────────────────
const hasPermission = (moduleName: string): boolean => {
  if (!currentUser.value) return false;

  const roleName = userRole.value.toLowerCase();
  if (roleName === 'administrador' || roleName === 'admin') return true;

  const permissions = currentUser.value.permissions;
  if (!permissions || !Array.isArray(permissions)) return false;

  const perm = permissions.find((p: any) => p.module_name === moduleName);
  return perm ? Boolean(perm.is_visible) : false;
};

// ── Definición Dinámica del Menú Lateral ────────────────────────────────────
const menuItems: MenuItem[] = [
  {
    label: 'Inicio',
    icon: House,
    target: 'Dashboard',
    visible: () => true
  },
  {
    label: 'Comunicados Internos',
    icon: FileText,
    target: 'internal-comunications',
    visible: () => !isRestrictedRole.value && (hasPermission('internal_comunications') || userRole.value === 'Docente' || userRole.value === 'Administrador'),
  },
  {
    label: 'Alumnado',
    icon: Users,
    target: 'students-management',
    visible: () => !isRestrictedRole.value && (userRole.value === 'Administrador' || userRole.value === 'admin' || hasPermission('students'))
  },
  {
    label: 'Docentes',
    icon: GraduationCap,
    target: 'teachers-management',
    visible: () => !isRestrictedRole.value && (userRole.value === 'Administrador' || userRole.value === 'admin')
  },
  {
    label: 'Usuarios Padres de Familia',
    icon: UserCheck,
    target: 'parent-users-management',
    visible: () => !isRestrictedRole.value && (userRole.value === 'Administrador' || userRole.value === 'admin' || userRole.value === 'Docente' || hasPermission('parents'))
  },
  {
    label: 'Deportes',
    icon: Trophy,
    target: 'sports-management',
    visible: () => !isRestrictedRole.value && hasPermission('sports')
  },
  {
    label: 'Próximos eventos',
    icon: Calendar,
    target: 'upcoming-events-management',
    visible: () => !isRestrictedRole.value && hasPermission('upcoming_events')
  },
  {
    label: 'Publicaciones',
    icon: LayoutDashboard,
    target: 'post-management',
    visible: () => !isRestrictedRole.value && hasPermission('posts')
  },
  {
    label: 'Comunicados oficiales',
    icon: Megaphone,
    target: 'official-comunication-management',
    visible: () => !isRestrictedRole.value && hasPermission('official_comunications')
  },
  {
    label: 'Calificaciones',
    icon: Award,
    target: 'grades-management',
    visible: () => !isRestrictedRole.value
  },
  {
    label: 'Calendario Escolar',
    icon: Calendar,
    target: 'school-calendar-management',
    visible: () => !isRestrictedRole.value && hasPermission('school_calendar')
  },
  {
    label: 'Usuarios del Colegio',
    icon: Users2,
    target: 'users-management',
    visible: () => !isRestrictedRole.value && (userRole.value === 'Administrador' || userRole.value === 'admin')
  },
];

const filteredMenuItems = computed(() => {
  return menuItems.filter(item => item.visible());
});

const canAccessSidebar = computed<boolean>(() => {
  return userRole.value.toLowerCase() !== 'empresa';
});

const shouldFixSidebar = computed<boolean>(() => {
  return !isRestrictedRole.value && userRole.value.toLowerCase() !== 'empresa';
});

const toggleSidebar = (): void => {
  if (canAccessSidebar.value) isSidebarOpen.value = !isSidebarOpen.value;
};

const closeSidebar = (): void => {
  isSidebarOpen.value = false;
};

const navigate = (routeName: string): void => {
  if (window.innerWidth < 1024 || isRestrictedRole.value) {
    closeSidebar();
  }
  router.push({ name: routeName });
};

const handleLogout = async (): Promise<void> => {
  try {
    await useApi('logout').post().json();
  } catch (err) {
    console.error('Error al notificar cierre al servidor:', err);
  } finally {
    authStore.logout();
  }
};

onMounted(async () => {
  if (authStore.isAuthenticated) {
    const { data } = await useApi('me').get().json();
    if (data.value?.status) {
      authStore.session.user = data.value.data as UserAccount;
    }
  }

  if (authStore.credentials && 'Notification' in window) {
    await requestForToken()
  }

  onMessage(messaging, (payload) => {
    if (payload.notification) {
      activePopupNotification.value = {
        title: payload.notification.title || 'Nueva Notificación',
        body: payload.notification.body || ''
      };

      setTimeout(() => {
        activePopupNotification.value = null;
      }, 5000);
    }
  });
});
</script>

<template>
  <div class="dashboard-layout">

    <header v-if="userRole.toLowerCase() !== 'empresa'" class="dashboard-navbar glass-card">
      <div class="navbar-left-zone">
        <button
            v-if="canAccessSidebar"
            type="button"
            class="menu-toggle-btn btn-ghost"
            @click="toggleSidebar"
            aria-label="Alternar menú de navegación"
        >
          <Menu class="nav-icon" />
        </button>
        <div class="navbar-brand">
          <img src="../images/campusDigital-logo.svg" alt="logo" width="200">
        </div>
      </div>
      <div class="navbar-user-zone">
        <span class="badge badge-primary">{{ authStore.session?.user?.role?.name || 'Usuario' }}</span>
      </div>
    </header>

    <header v-else class="dashboard-navbar glass-card navbar-enterprise">
      <div class="navbar-left-zone">
        <div class="navbar-brand">
          <img src="../images/campusDigital-logo.svg" alt="logo" width="200">
        </div>
        <div class="enterprise-divider"></div>
        <nav class="enterprise-nav">
          <button type="button" class="nav-enterprise-btn" @click="navigate('school-management')">
            <School :size="16" />
            <span>Registrar Escuelas</span>
          </button>
          <button type="button" class="nav-enterprise-btn" @click="navigate('subject-management')">
            <BookOpenCheck :size="16" />
            <span>Registrar Materias</span>
          </button>
          <button type="button" class="nav-enterprise-btn" @click="navigate('system-setup')">
            <Settings :size="16" />
            <span>Configuración Global</span>
          </button>
        </nav>
      </div>

      <div class="navbar-user-zone">
        <span class="badge badge-enterprise">Socio Corporativo / Empresa</span>
        <button type="button" class="btn-logout-enterprise btn-ghost" @click="handleLogout" title="Cerrar Sesión">
          <LogOut :size="18" />
        </button>
      </div>
    </header>

    <div class="dashboard-body">
      <aside
          v-if="canAccessSidebar"
          class="dashboard-sidebar glass-card"
          :class="{ 'sidebar-open': isSidebarOpen, 'sidebar-restricted': isRestrictedRole }"
      >
        <nav class="sidebar-nav">
          <div class="nav-top-group">
            <button
                v-for="item in filteredMenuItems"
                :key="item.target"
                type="button"
                class="sidebar-link"
                @click="navigate(item.target)"
            >
              <component :is="item.icon" class="sidebar-icon" />
              <span class="sidebar-text">{{ item.label }}</span>
            </button>
          </div>

          <div class="nav-bottom-group">
            <div class="sidebar-divider"></div>

            <button type="button" class="sidebar-link" @click="navigate('settings')">
              <Settings class="sidebar-icon" />
              <span class="sidebar-text">Configuración</span>
            </button>

            <button type="button" class="sidebar-link logout-link" @click="handleLogout">
              <LogOut class="sidebar-icon" />
              <span class="sidebar-text">Cerrar Sesión</span>
            </button>
          </div>
        </nav>
      </aside>

      <div v-if="isSidebarOpen && canAccessSidebar" class="sidebar-overlay" @click="closeSidebar"></div>

      <main
          class="dashboard-main-content"
          :class="{
          'content-shifted': isSidebarOpen && shouldFixSidebar,
          'full-width-content': !shouldFixSidebar
        }"
      >
        <RouterView />
      </main>
    </div>
  </div>
</template>

<style scoped>
.dashboard-layout {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 100vh;
}

.dashboard-navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 65px;
  padding: 0 1.5rem;
  margin: 10px;
  border-radius: var(--radius-md);
  z-index: 100;
}

.navbar-enterprise {
  background: var(--marino-100, #0C1E3D) !important;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.enterprise-divider {
  width: 1.5px;
  height: 24px;
  background: rgba(255, 255, 255, 0.2);
  margin: 0 0.5rem;
}

.enterprise-nav {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.nav-enterprise-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  background: transparent;
  border: none;
  border-radius: var(--radius-sm);
  color: #C8D8EC;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.nav-enterprise-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.badge-enterprise {
  background: rgba(201, 168, 76, 0.15);
  color: #C9A84C;
  border: 1.5px solid rgba(201, 168, 76, 0.3);
  font-size: 11px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: var(--radius-sm);
}

.btn-logout-enterprise {
  background: transparent;
  border: none;
  color: rgba(255, 255, 255, 0.6);
  cursor: pointer;
  padding: 8px;
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  transition: color 0.2s, background 0.2s;
}

.btn-logout-enterprise:hover {
  background: rgba(220, 38, 38, 0.15);
  color: #EF4444;
}

.navbar-left-zone {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.navbar-brand {
  display: flex;
  align-items: center;
}

.menu-toggle-btn {
  background: transparent;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px;
  border-radius: var(--radius-sm);
  color: var(--text-main);
  transition: background 0.2s;
}

.menu-toggle-btn:hover {
  background: var(--navy-900);
}

.nav-icon {
  width: 24px;
  height: 24px;
}

.dashboard-body {
  display: flex;
  flex: 1;
  position: relative;
  width: 100%;
}

.dashboard-sidebar {
  position: fixed;
  top: 85px;
  left: -280px;
  bottom: 15px;
  width: 260px;
  z-index: 90;
  padding: 1.5rem 1rem;
  transition: left 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
  display: flex;
  flex-direction: column;
}

.dashboard-sidebar.sidebar-open {
  left: 10px;
}

.sidebar-nav {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: 100%;
}

.nav-top-group {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.nav-bottom-group {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  margin-top: auto;
}

.sidebar-link {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 8px 12px;
  border: none;
  background: transparent;
  border-radius: var(--radius-md);
  color: var(--text-muted);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
  transition: background 0.2s, color 0.2s;
}

.sidebar-link:hover {
  background: var(--primary-soft);
  color: var(--primary);
}

.sidebar-icon {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.sidebar-divider {
  margin: 0.5rem 0;
  border-top: 1px solid var(--border-default);
}

.logout-link {
  color: var(--error);
}
.logout-link:hover {
  background: var(--error-soft);
  color: var(--error);
}

.sidebar-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(12, 30, 61, 0.15);
  backdrop-filter: blur(2px);
  z-index: 85;
}

.dashboard-main-content {
  flex: 1;
  padding: 10px 15px 20px 15px;
  overflow-x: hidden;
  transition: padding-left 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
  width: 100%;
}

.full-width-content {
  padding-left: 15px !important;
}

@media (min-width: 1024px) {
  .sidebar-overlay {
    display: none;
  }

  .dashboard-main-content.content-shifted {
    padding-left: 285px;
  }
}
</style>