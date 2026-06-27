<template>
  <div class="glass-layout">
    <aside class="compact-sidebar">
      <div class="sidebar-brand">
        <div class="brand-logo">
          <GraduationCap class="logo-svg" />
        </div>
        <span class="brand-name">Campus<span class="dot">.</span></span>
      </div>

      <nav class="sidebar-nav">
        <button class="nav-item active">
          <LayoutDashboard class="nav-icon" />
          <span>Panel Principal</span>
        </button>
      </nav>

      <div class="sidebar-user">
        <div class="user-avatar">AD</div>
        <div class="user-meta">
          <span class="user-username">Admin</span>
          <span class="user-role">Gestor</span>
        </div>
        <button class="action-btn-logout" title="Cerrar Sesión">
          <LogOut class="logout-icon" />
        </button>
      </div>
    </aside>

    <div class="viewport-wrapper">
      <header class="floating-header">
        <div class="header-breadcrumb">
          <span class="crumb-parent">Institución</span>
          <span class="crumb-separator">/</span>
          <span class="crumb-current">Panel</span>
        </div>

        <div class="header-actions">
          <span class="badge-status">Ciclo 2025-2026</span>
        </div>
      </header>

      <main class="router-view-container">
        <router-view />
      </main>
    </div>
  </div>
</template>

<script setup>
import { GraduationCap, LayoutDashboard, LogOut } from 'lucide-vue-next';
</script>

<style scoped>
.glass-layout {
  display: flex;
  min-height: 100vh;
  background-color: #fafafa;
  color: #171717;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  padding: 0.75rem; /* Menor padding para ganar pixeles en pantallas de laptop */
  gap: 1rem;
  box-sizing: border-box;
}

.compact-sidebar {
  width: 210px; /* Reducido de 240px a 210px para laptops */
  background-color: #ffffff;
  border: 1px solid #e5e5e5;
  border-radius: 1rem;
  padding: 1.25rem 0.75rem;
  display: flex;
  flex-direction: column;
}

.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding-bottom: 1.25rem;
  border-b: 1px dashed #e5e5e5;
}

.brand-logo {
  background-color: #171717;
  color: #ffffff;
  width: 1.85rem;
  height: 1.85rem;
  border-radius: 0.4rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.logo-svg { width: 1rem; height: 1rem; }
.brand-name { font-weight: 700; font-size: 1rem; letter-spacing: -0.03em; }
.brand-name .dot { color: #4f46e5; }
.sidebar-nav { margin-top: 1.25rem; flex: 1; }

.nav-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  background: none;
  border: none;
  padding: 0.55rem 0.65rem;
  border-radius: 0.6rem;
  font-size: 0.85rem;
  font-weight: 500;
  color: #737373;
  cursor: pointer;
}

.nav-item.active, .nav-item:hover { background-color: #f5f5f5; color: #171717; }
.nav-icon { width: 1rem; height: 1rem; }

.sidebar-user { display: flex; align-items: center; gap: 0.5rem; background-color: #f5f5f5; padding: 0.5rem; border-radius: 0.75rem; }
.user-avatar { width: 2rem; height: 2rem; border-radius: 0.5rem; background-color: #171717; color: #ffffff; display: flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: 700; }
.user-meta { display: flex; flex-direction: column; flex: 1; min-width: 0; }
.user-username { font-size: 0.8rem; font-weight: 600; color: #171717; }
.user-role { font-size: 0.7rem; color: #737373; }
.action-btn-logout { background: none; border: none; color: #a3a3a3; cursor: pointer; padding: 0.2rem; display: flex; }
.action-btn-logout:hover { color: #ef4444; }
.logout-icon { width: 1rem; height: 1rem; }

.viewport-wrapper { flex: 1; display: flex; flex-direction: column; min-width: 0; gap: 0.75rem; }

.floating-header {
  background-color: #ffffff;
  border: 1px solid #e5e5e5;
  border-radius: 1rem;
  height: 3.2rem;
  padding: 0 1.25rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.header-breadcrumb { display: flex; align-items: center; gap: 0.4rem; font-size: 0.8rem; }
.crumb-parent { color: #a3a3a3; }
.crumb-separator { color: #e5e5e5; }
.crumb-current { color: #171717; }
.badge-status { font-size: 0.7rem; background-color: #fafafa; border: 1px solid #e5e5e5; padding: 0.25rem 0.6rem; border-radius: 9999px; }

.router-view-container {
  flex: 1;
  overflow-y: auto;
}

.glass-layout {
  display: flex;
  width: 100%; /* <-- Asegúrate de que tenga esto */
  min-height: 100vh;
  /* ... el resto de tus estilos del layout ... */
}
</style>