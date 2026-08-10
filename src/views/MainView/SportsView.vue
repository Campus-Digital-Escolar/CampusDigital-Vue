<script setup>
import { ref, computed, onMounted } from 'vue'
import { Plus, Search, Filter, X, Wrench, Dumbbell, Trophy, Calendar, Activity, User, Medal} from 'lucide-vue-next'
import { useApi } from '@/composables/useApi'

/* ── ESTADOS Y REPOSITORIOS REACTIVOS ──────────────────────────────── */
const activeTab = ref('sports')
const searchQuery = ref('')
const filterActive = ref(false)
const showDevModal = ref(false)
const currentModalTask = ref('')

/* ── CONSUMO DE API ────────────────────────────────────────────────── */
const { data: sportsList, loading: loadingSports, execute: fetchSports } = useApi('/api/sports', { initialData: [] })
const { data: matchesList, loading: loadingMatches, execute: fetchMatches } = useApi('/api/matches', { initialData: [] })
const { data: standings, loading: loadingStandings, execute: fetchStandings } = useApi('/api/standings', { initialData: [] })

onMounted(() => {
  fetchSports()
  fetchMatches()
  fetchStandings()
})

/* ── FILTROS COMPUTADOS ────────────────────────────────────────────── */
const filteredSports = computed(() => {
  if (!sportsList.value) return []
  if (!searchQuery.value) return sportsList.value
  const q = searchQuery.value.toLowerCase()
  return sportsList.value.filter(s =>
      s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)
  )
})

const filteredMatches = computed(() => {
  if (!matchesList.value) return []
  if (!searchQuery.value) return matchesList.value
  const q = searchQuery.value.toLowerCase()
  return matchesList.value.filter(m =>
      m.homeTeam.toLowerCase().includes(q) ||
      m.awayTeam.toLowerCase().includes(q) ||
      m.tournament.toLowerCase().includes(q)
  )
})

/* ── MANEJADORES DE MODALES ────────────────────────────────────────── */
const openDevModal = (taskName) => {
  currentModalTask.value = taskName
  showDevModal.value = true
}
</script>

<template>
  <div class="cards-container-wrapper">
    <div class="sports-page">
      <!-- ── CABECERA DE LA PÁGINA ─────────────────────────────────────────── -->
      <header class="page-header">
        <div>
          <p class="page-eyebrow">Módulo de Gestión</p>
          <h1 class="page-title">Deportes y Encuentros</h1>
        </div>
        <button class="btn-blue" @click="openDevModal('Registrar Nuevo Deporte / Partido')">
          <Plus :size="18" />
          Nuevo Registro
        </button>
      </header>

      <!-- ── PESTAÑAS DE NAVEGACIÓN DE LA VISTA ────────────────────────────── -->
      <nav class="modal-tabs--equidistant">
        <button
            class="tab-link"
            :class="{ 'tab-link--active': activeTab === 'sports' }"
            @click="activeTab = 'sports'"
        >
          <Dumbbell :size="16" />
          Disciplinas
        </button>
        <button
            class="tab-link"
            :class="{ 'tab-link--active': activeTab === 'matches' }"
            @click="activeTab = 'matches'"
        >
          <Activity :size="16" />
          Partidos En Vivo / Agendados
        </button>
        <button
            class="tab-link"
            :class="{ 'tab-link--active': activeTab === 'standings' }"
            @click="activeTab = 'standings'"
        >
          <Trophy :size="16" />
          Tabla de Posiciones
        </button>
      </nav>

      <!-- ── BARRA DE HERRAMIENTAS Y BÚSQUEDA ──────────────────────────────── -->
      <div class="list-toolbar">
        <div class="toolbar-left-actions">
          <div class="search-wrap">
            <Search class="search-icon" :size="16" />
            <input
                v-model="searchQuery"
                type="text"
                class="field-input search-input"
                placeholder="Buscar deportes, equipos o partidos..."
            />
          </div>
          <button class="btn-filter" :class="{ 'btn-filter--active': filterActive }" @click="filterActive = !filterActive">
            <Filter :size="16" />
            Filtros
          </button>
        </div>
      </div>

      <!-- ── SECCIÓN 1: REJILLA DE DEPORTES (TAB 'SPORTS') ─────────────────── -->
      <section v-if="activeTab === 'sports'" class="sports-grid">
        <div v-if="loadingSports" class="loading-state">Cargando disciplinas...</div>
        <div v-else v-for="sport in filteredSports" :key="sport.id" class="card-item-wrapper">
          <article class="sport-card" @click="openDevModal(`Detalles de ${sport.name}`)">
            <div class="sport-card__header">
              <div class="header-title-area">
                <div class="sport-icon-wrapper">
                  <Dumbbell :size="20" class="text-slate-600" />
                </div>
                <div>
                  <h3 class="sport-title">{{ sport.name }}</h3>
                  <span class="category-badge" :class="`badge-${sport.categoryKey}`">
                    {{ sport.category }}
                  </span>
                </div>
              </div>
              <span class="status-pill" :class="`status-${sport.status}`">
                {{ sport.statusLabel }}
              </span>
            </div>

            <div class="match-details-box">
              <span class="match-details-title">Información General</span>
              <ul>
                <li>Equipos inscritos: {{ sport.teamsCount }}</li>
                <li>Modalidad: {{ sport.mode }}</li>
              </ul>
            </div>

            <footer class="sport-card__footer">
              <span>Actualizado: {{ sport.lastUpdated }}</span>
              <div class="card-edit-overlay" @click.stop>
                <button class="btn-edit-card" @click="openDevModal(`Editar ${sport.name}`)">
                  Editar
                </button>
                <button class="btn-edit-card btn-delete" @click="openDevModal(`Eliminar ${sport.name}`)">
                  Borrar
                </button>
              </div>
            </footer>
          </article>
        </div>
      </section>

      <!-- ── SECCIÓN 2: PARTIDOS Y RESULTADOS (TAB 'MATCHES') ──────────────── -->
      <section v-if="activeTab === 'matches'" class="cards-grid">
        <div v-if="loadingMatches" class="loading-state">Cargando encuentros...</div>
        <article v-else v-for="match in filteredMatches" :key="match.id" class="match-card" @click="openDevModal(`Detalles del Encuentro #${match.id}`)">
          <div class="match-card__header">
            <div>
              <span class="category-badge" :class="`badge-${match.sportKey}`">{{ match.sportName }}</span>
              <h3 class="sport-title" style="margin-top: 4px;">{{ match.tournament }}</h3>
            </div>
            <span class="status-pill" :class="`status-${match.status}`">
              <span v-if="match.status === 'live'" class="live-dot"></span>
              {{ match.statusLabel }}
            </span>
          </div>

          <div class="match-score-box">
            <div class="team-info">
              <span>{{ match.homeTeam }}</span>
            </div>
            <div class="score-display">
              {{ match.homeScore }} - {{ match.awayScore }}
            </div>
            <div class="team-info">
              <span>{{ match.awayTeam }}</span>
            </div>
          </div>

          <footer class="match-card__footer">
            <span>Ubicación: {{ match.venue }} | Horario: {{ match.time }}</span>
            <div class="card-edit-overlay" @click.stop>
              <button class="btn-edit-card" @click="openDevModal(`Gestionar Marcador Partido #${match.id}`)">
                Marcador
              </button>
            </div>
          </footer>
        </article>
      </section>

      <!-- ── SECCIÓN 3: TABLA DE POSICIONES (TAB 'STANDINGS') ──────────────── -->
      <section v-if="activeTab === 'standings'" class="data-table-container">
        <div v-if="loadingStandings" class="loading-state">Cargando clasificación...</div>
        <table v-else class="sports-table">
          <thead>
          <tr>
            <th>Pos.</th>
            <th>Equipo / Participante</th>
            <th>PJ</th>
            <th>G</th>
            <th>E</th>
            <th>P</th>
            <th>Pts</th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="(team, index) in standings" :key="team.id">
            <td><strong>#{{ index + 1 }}</strong></td>
            <td>{{ team.name }}</td>
            <td>{{ team.played }}</td>
            <td>{{ team.won }}</td>
            <td>{{ team.drawn }}</td>
            <td>{{ team.lost }}</td>
            <td><strong>{{ team.points }}</strong></td>
          </tr>
          </tbody>
        </table>
      </section>

      <!-- ── MODAL "EN DESARROLLO" ─────────────────────────────────────────── -->
      <div v-if="showDevModal" class="modal-overlay" @click.self="showDevModal = false">
        <div class="modal-card">
          <header class="modal-header">
            <div>
              <h2 class="modal-title">Acción en Desarrollo</h2>
              <p class="modal-subtitle">Módulo Deportivo</p>
            </div>
            <button class="icon-close" @click="showDevModal = false">
              <X :size="20" />
            </button>
          </header>

          <div class="modal-body dev-modal-body">
            <div class="dev-modal-icon">
              <Wrench :size="28" class="text-amber-600" />
            </div>
            <h3 style="margin:0; color:#0c1e3d;">{{ currentModalTask }}</h3>
            <p style="font-size: 13.5px; color: #64748b; margin: 0;">
              Esta funcionalidad está siendo integrada con el servidor. Estará disponible en la próxima actualización del sistema.
            </p>
          </div>

          <footer class="modal-footer">
            <button class="btn-filter" @click="showDevModal = false">Entendido</button>
          </footer>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ── CONTENEDOR PRINCIPAL Y CRISTALIZACIÓN (GLASSMORPHISM) ─────────── */
.cards-container-wrapper {
  width: 100%;
  margin: 0 auto;
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 16px;
  padding: 1.5rem;
  box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.07);
}

.sports-page {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding-bottom: 2rem;
}

.loading-state {
  padding: 2rem;
  text-align: center;
  color: #64748b;
  font-size: 14px;
}

/* ── CABECERA DE LA PÁGINA ─────────────────────────────────────────── */
.page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.page-eyebrow {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  color: #64748b;
  margin: 0 0 4px;
}

.page-title {
  font-size: 1.6rem;
  font-weight: 700;
  color: #0c1e3d;
  margin: 0;
  letter-spacing: -0.4px;
}

/* ── REJILLA DE TARJETAS Y CONTENIDO ───────────────────────────────── */
.cards-grid {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  width: 100%;
  max-width: 950px;
  margin: 0 auto;
}

.sports-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 1.25rem;
  width: 100%;
}

.card-item-wrapper {
  position: relative;
  display: flex;
  flex-direction: column;
}

/* ── TARJETAS DE DEPORTES Y ENCUENTROS ────────────────────────────── */
.sport-card, .match-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
  cursor: pointer;
}

.sport-card:hover, .match-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 16px rgba(12, 30, 61, 0.08);
  border-color: #cbd5e1;
}

.sport-card__header, .match-card__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}

.header-title-area {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.sport-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: #0c1e3d;
  margin: 0;
}

.sport-icon-wrapper {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #e2e8f0;
}

/* ── INSIGNIAS Y ESTADOS DE DEPORTES/ENCUENTROS ────────────────────── */
.category-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 20px;
  text-transform: uppercase;
}

.badge-futbol { background: #dcfce7; color: #15803d; }
.badge-baloncesto { background: #fef3c7; color: #d97706; }
.badge-voleibol { background: #e0f2fe; color: #0284c7; }
.badge-atletismo { background: #f3e8ff; color: #9333ea; }
.badge-general { background: #f1f5f9; color: #475569; }

.status-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.status-pill.status-active,
.status-pill.status-completed {
  background-color: #dcfce7;
  color: #15803d;
}

.status-pill.status-in_development,
.status-pill.status-scheduled {
  background-color: #fef3c7;
  color: #b45309;
}

.status-pill.status-ongoing,
.status-pill.status-live {
  background-color: #fee2e2;
  color: #dc2626;
  font-weight: 700;
}

.status-pill.status-inactive,
.status-pill.status-cancelled {
  background-color: #f1f5f9;
  color: #64748b;
}

.live-dot {
  width: 6px;
  height: 6px;
  background-color: #dc2626;
  border-radius: 50%;
  animation: pulse-live 1.2s infinite ease-in-out;
}

@keyframes pulse-live {
  0% { transform: scale(0.95); opacity: 1; }
  50% { transform: scale(1.4); opacity: 0.4; }
  100% { transform: scale(0.95); opacity: 1; }
}

/* ── MARCADORES Y DETALLES DEL PARTIDO ────────────────────────────── */
.match-score-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 12px 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.team-info {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  font-weight: 600;
  color: #0c1e3d;
}

.score-display {
  font-size: 1.25rem;
  font-weight: 800;
  color: #2563eb;
  background: #eef2f8;
  padding: 2px 10px;
  border-radius: 6px;
}

.match-details-box {
  background: #f8fafc;
  border-left: 3px solid #2563eb;
  padding: 10px 14px;
  border-radius: 0 8px 8px 0;
}

.match-details-title {
  font-size: 12px;
  font-weight: 700;
  color: #0c1e3d;
  display: block;
  margin-bottom: 4px;
}

.match-details-box ul {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  color: #475569;
}

/* ── FOOTER DE LA TARJETA Y ACCIONES ──────────────────────────────── */
.sport-card__footer, .match-card__footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px solid #f1f5f9;
  padding-top: 0.75rem;
  margin-top: 0.25rem;
  font-size: 12px;
  color: #64748b;
}

.card-edit-overlay {
  display: flex;
  gap: 6px;
}

.btn-edit-card {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 600;
  border-radius: 6px;
  border: 1.5px solid #D8E2ED;
  background-color: #FFFFFF;
  color: #0C1E3D;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-edit-card:hover {
  border-color: #2563EB;
  background-color: #2563EB;
  color: #FFFFFF;
}

.btn-delete:hover {
  border-color: #ef4444;
  background-color: #ef4444;
  color: #ffffff;
}

/* ── BOTONES PRINCIPALES Y NAVEGACIÓN ─────────────────────────────── */
.btn-blue {
  height: 42px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 18px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  font-size: 13.5px;
  font-weight: 700;
  color: #FFFFFF;
  cursor: pointer;
  background: linear-gradient(135deg, #2563EB 0%, #1D4ED8 40%, #1E40AF 70%, #0F172A 100%);
  box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.btn-blue:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.48);
}

.btn-filter {
  height: 42px;
  background-color: #F4F7FA;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1.5px solid #D8E2ED;
  font-size: 13px;
  font-weight: 600;
  color: #0C1E3D;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-filter--active, .btn-filter:hover {
  border-color: #4A6FA5;
  background-color: #EEF2F8;
  color: #0C1E3D;
}

.toolbar-left-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.list-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

/* ── TABLAS DE CLASIFICACIÓN / RANKINGS ───────────────────────────── */
.data-table-container {
  background: #ffffff;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.sports-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
}

.sports-table th {
  background: #f8fafc;
  color: #0c1e3d;
  font-weight: 700;
  text-align: left;
  padding: 12px 16px;
  border-bottom: 1px solid #e2e8f0;
}

.sports-table td {
  padding: 12px 16px;
  border-bottom: 1px solid #f1f5f9;
  color: #334155;
}

.sports-table tr:hover td {
  background-color: #f8fafc;
}

/* ── PESTAÑAS (TABS) ───────────────────────────────────────────────── */
.modal-tabs--equidistant {
  display: flex;
  width: 100%;
  padding: 4px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(216, 226, 237, 0.7);
}

.modal-tabs--equidistant .tab-link {
  flex: 1;
  justify-content: center;
  text-align: center;
  border-radius: 6px;
  padding: 10px 12px;
  border: none;
  background: transparent;
  font-size: 13px;
  font-weight: 500;
  color: #64748b;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s ease;
}

.modal-tabs--equidistant .tab-link--active {
  background: rgba(255, 255, 255, 0.9);
  color: #244d8a;
  font-weight: 600;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
}

/* ── BUSCADOR ──────────────────────────────────────────────────────── */
.search-wrap {
  position: relative;
  width: 320px;
}

.search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: #64748b;
  pointer-events: none;
}

.search-input {
  padding-left: 36px;
}

.field-input {
  height: 42px;
  border-radius: 8px;
  border: 1.5px solid #D8E2ED;
  background-color: #F4F7FA;
  font-size: 13.5px;
  color: #0C1E3D;
  padding: 0 14px;
  width: 100%;
  box-sizing: border-box;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.field-input:focus {
  border-color: #4A6FA5;
  background-color: #FFFFFF;
  outline: none;
}

/* ── MODALES ───────────────────────────────────────────────────────── */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.modal-card {
  width: 100%;
  max-width: 500px;
  background: #fff;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.15);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-header {
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.modal-title {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
  color: #0c1e3d;
}

.modal-subtitle {
  margin: 2px 0 0;
  font-size: 12px;
  color: #64748b;
}

.modal-footer {
  padding: 1rem 1.5rem;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  background: #f8fafc;
}

.icon-close {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border: none;
  color: #64748b;
  background: transparent;
  transition: all 0.2s ease;
}

.icon-close:hover {
  background: #fef2f2;
  color: #ef4444;
}

.dev-modal-body {
  text-align: center;
  padding: 2rem 1.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.dev-modal-icon {
  width: 60px;
  height: 60px;
  background: #fef3c7;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>