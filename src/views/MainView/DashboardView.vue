<script setup lang="ts">
import { computed, onMounted, type Component } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import { useApi } from '@/composables/useApi'
import {
  Award, Trophy, LayoutDashboard, Megaphone,
  Image, Calendar, FileText, Radio, CheckSquare
} from 'lucide-vue-next'

interface ModuleItem {
  route: string;
  label: string;
  icon: Component;
  color: string;
  soft: string;
  moduleKey: string;
  disabled?: boolean;
}

interface MeResponse {
  status: boolean;
  data: any;
}

const router = useRouter()
const auth   = useAuthStore()

// ── LÓGICA DE SALUDO DINÁMICO SEGÚN LA HORA ─────────────────────────────────
const greeting = computed(() => {
  const hour = new Date().getHours()

  if (hour >= 6 && hour < 12) {
    return 'Buenos días'
  } else if (hour >= 12 && hour < 20) {
    return 'Buenas tardes'
  } else {
    return 'Buenas noches'
  }
})

const allModules: ModuleItem[] = [
  { route: 'honor-roll',              label: 'Cuadro de Honor',      icon: Award,           color: 'var(--warning)',     soft: 'var(--gold-900, #f5efd8)', moduleKey: 'honor-roll' },
  { route: 'sports',                  label: 'Deportes',             icon: Trophy,          color: 'var(--success)',     soft: 'var(--success-soft)', moduleKey: 'sports' },
  { route: 'posts',                   label: 'Muro Escolar',         icon: LayoutDashboard, color: 'var(--info)',        soft: 'var(--info-soft)', moduleKey: 'posts' },
  { route: 'official-comunications',  label: 'Comunicado Oficial',   icon: Megaphone,       color: '#6b21a8',            soft: '#f3e8ff', moduleKey: 'official_comunications' },
  { route: 'galleries',               label: 'Galería',              icon: Image,           color: '#0f766e',            soft: '#ccfbf1', moduleKey: 'galleries' },
  { route: 'school-calendar',         label: 'Calendario',           icon: Calendar,        color: 'var(--text-muted)',  soft: 'var(--navy-900, #eef2f8)', moduleKey: 'school_calendar' },
  { route: 'internal-comunications',  label: 'Comunicados Internos', icon: FileText,        color: 'var(--primary)',     soft: 'var(--primary-soft)', moduleKey: 'internal_comunications' },
  // Módulos desactivados
  { route: 'live-matches',            label: 'Partidos en vivo',     icon: Radio,           color: '#64748b',  soft: '#f1f5f9', moduleKey: 'live_matches', disabled: true },
  { route: 'tasks',                   label: 'Tareas',               icon: CheckSquare,     color: '#64748b',  soft: '#f1f5f9', moduleKey: 'tasks', disabled: true },
]

// ── PROPIEDAD COMPUTADA PARA FILTRAR SEGÚN ROL Y PERMISOS ─────────────────
const modules = computed(() => {
  const user = auth.session?.user
  if (!user) return []

  const roleName = (user.role?.name || '').toLowerCase()
  const roleSlug = (user.role?.slug || '').toLowerCase()

  const isAdmin = roleSlug === 'admin' || roleSlug === 'administrador' || roleName === 'administrador' || roleName === 'admin'

  const isFamilyOrStudent =
      roleSlug.includes('parent') || roleSlug.includes('student') ||
      roleName.includes('padre_de_familia') || roleName.includes('estudiante')

  const permissions = user.permissions || []

  return allModules.filter(mod => {
    if (mod.disabled) return true
    if (isAdmin) return true

    const userPerm = permissions.find((p: any) => p.module_name === mod.moduleKey)

    if (isFamilyOrStudent) {
      if (userPerm && userPerm.is_visible === false) return false
      return true
    }

    return userPerm ? Boolean(userPerm.is_visible) : false
  })
})

const isLastOdd = (i: number): boolean => {
  return modules.value.length % 2 !== 0 && i === modules.value.length - 1
}

const navigate = (routeName: string): void => {
  router.push({ name: routeName })
}

onMounted(async () => {
  if (auth.isAuthenticated) {
    try {
      const { data } = await useApi('me').get().json<MeResponse>()
      if (data.value?.status) {
        auth.session.user = data.value.data
      }
    } catch (err) {
      console.error('Error al recuperar sesión:', err)
    }
  }
})
</script>

<template>
  <div class="dashboard">

    <div class="welcome">
      <h2 class="welcome-name">
        {{ greeting }}, {{ auth.session?.user?.name || 'Usuario' }}
      </h2>
      <p class="welcome-sub">
        Módulos disponibles para la jornada escolar de hoy.
      </p>
    </div>

    <div class="modules-grid">
      <button
          v-for="(mod, i) in modules"
          :key="mod.route"
          type="button"
          class="module-tile"
          :class="{ 'module-tile--full': isLastOdd(i), 'module-tile--disabled': mod.disabled }"
          :style="{ '--tile-color': mod.color, '--tile-soft': mod.soft }"
          @click="navigate(mod.route)"
      >
          <span class="tile-icon-wrap">
            <component :is="mod.icon" class="tile-icon" :stroke-width="1.5" />
          </span>
        <span
            class="tile-name">{{ mod.label }}
            <span v-if="mod.disabled" class="badge-soon">Próximamente</span>
        </span>
      </button>
    </div>

  </div>
</template>

<style scoped>
.dashboard {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding: 0.25rem 0 1.5rem;
}

.welcome-name {
  font-size: 1.4rem;
  font-weight: 700;
  color: var(--text-main);
  margin: 0;
}

.welcome-sub {
  font-size: 0.875rem;
  color: var(--text-muted);
  margin: 0.25rem 0 0;
}

.modules-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.875rem;
}

.module-tile--full {
  grid-column: 1 / -1;
}

@media (min-width: 1024px) {
  .modules-grid {
    /* Configurado en bloques de 3 columnas */
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-auto-rows: 148px;
  }
  .module-tile--full {
    grid-column: auto;
  }
}

.module-tile {
  appearance: none;
  font-family: inherit;
  cursor: pointer;
  background: var(--bg-card-glass);
  border: 1px solid var(--border-glass);
  border-radius: var(--radius-lg);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: var(--shadow-sm);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.85rem;
  padding: 1.75rem 1rem;
  min-height: 148px;
  transition:
      transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1),
      box-shadow 0.2s ease,
      border-color 0.2s ease,
      opacity 0.2s ease;
}

.module-tile:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
  border-color: var(--border-strong);
}

.module-tile:active:not(:disabled)  { transform: scale(0.975); }

.module-tile:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}

/* Estilos específicos para módulos desactivados en tonos grises */
.module-tile--disabled {
  background: rgba(100, 116, 139, 0.04);
  border-color: rgba(100, 116, 139, 0.15);
  opacity: 0.7;
  cursor: not-allowed;
}

.module-tile--disabled .tile-name {
  color: #64748b;
}

.badge-soon {
  display: block;
  font-size: 0.65rem;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #94a3b8;
  margin-top: 0.2rem;
}

@media (max-width: 1023px) {
  .module-tile--full {
    flex-direction: row;
    justify-content: flex-start;
    padding: 1.25rem 1.5rem;
    min-height: auto;
    gap: 1.1rem;
  }

  .module-tile--full .tile-name {
    text-align: left;
    font-size: 1rem;
  }
}

.tile-icon-wrap {
  width: 3.6rem;
  height: 3.6rem;
  border-radius: var(--radius-md);
  background: var(--tile-soft);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: transform 0.2s ease;
}

.module-tile:hover:not(:disabled) .tile-icon-wrap {
  transform: scale(1.06);
}

.tile-icon {
  width: 2rem;
  height: 2rem;
  color: var(--tile-color);
}

.tile-name {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--text-main);
  text-align: center;
  line-height: 1.3;
}

@media (prefers-reduced-motion: reduce) {
  .module-tile,
  .tile-icon-wrap { transition: none !important; }
}
</style>