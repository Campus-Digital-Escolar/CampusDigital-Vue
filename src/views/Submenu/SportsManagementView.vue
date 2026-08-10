<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import {
  Plus, ArrowLeft, Dumbbell, Trophy, Calendar, Users, Activity, X, Image as ImageIcon,
  Search, Award, CircleOff, Medal, Waves, Bike, Loader2, Save, Radio, School, BarChart2, Check
} from 'lucide-vue-next'
import { useApi } from '@/composables/useApi'

/* ── CATÁLOGO DE ÍCONOS DISPONIBLES PARA UN DEPORTE ────────────────── */
const iconOptions = [
  { key: 'Trophy', label: 'Trofeo', component: Trophy },
  { key: 'Dumbbell', label: 'Mancuerna', component: Dumbbell },
  { key: 'Activity', label: 'Actividad', component: Activity },
  { key: 'Medal', label: 'Medalla', component: Medal },
  { key: 'Waves', label: 'Acuático', component: Waves },
  { key: 'Bike', label: 'Ciclismo', component: Bike },
]

function iconFor(key) {
  return iconOptions.find(o => o.key === key)?.component || Trophy
}

const currentUser = ref(null)

// Computed para determinar si el usuario es Admin Global / Empresa (sin escuela fija)
const isGlobalAdmin = computed(() => {
  return !currentUser.value?.school_id
})


const sportCategories = ['Balompié', 'Cancha', 'Acuático', 'Individual', 'General']
const selectedImagePreview = ref(null)

/* ── LISTADO GENERAL DE DEPORTES ───────────────────────────────────── */
const sportsList = ref([])
const schoolsList = ref([])
const loadingSports = ref(false)
const search = ref('')

const educationalLevelsList = ref([])
const stagesList = ref([])
const teachersList = ref([])

async function fetchSchools() {
  try {
    const { data } = await useApi('schools').get().json()
    schoolsList.value = data.value?.data || [
      { id: 1, name: 'Escuela Principal' },
      { id: 2, name: 'Colegio San Agustín' }
    ]
  } catch {
    schoolsList.value = [{ id: 1, name: 'Escuela Principal' }]
  }
}

async function fetchMatchCatalogs() {
  try {
    const [levelsRes, stagesRes] = await Promise.all([
      useApi('educational-levels').get().json(),
      useApi('sport-stages').get().json()
    ])
    educationalLevelsList.value = levelsRes.data.value?.data || []
    stagesList.value = stagesRes.data.value?.data || []
  } catch {
    // Valores por defecto si la API no está lista
    educationalLevelsList.value = [{ id: 1, name: 'General / Secundaria' }]
    stagesList.value = [{ id: 1, name: 'Fase Regular' }]
  }
}

async function fetchSports() {
  loadingSports.value = true
  try {
    const { data } = await useApi('sports').get().json()
    sportsList.value = data.value?.data || []
  } finally {
    loadingSports.value = false
  }
}

async function fetchTeachers() {
  try {
    const { data } = await useApi('teachers').get().json()
    teachersList.value = data.value?.data || []
  } catch {
    teachersList.value = []
  }
}

const filteredSports = computed(() => {
  if (!search.value.trim()) return sportsList.value
  const q = search.value.toLowerCase()
  return sportsList.value.filter(s =>
      s.name?.toLowerCase().includes(q) || s.category?.toLowerCase().includes(q) || s.schoolName?.toLowerCase().includes(q)
  )
})

onMounted(() => {
  fetchSchools()
  fetchSports()
  fetchMatchCatalogs()
  fetchTeachers()
})

/* ── MODAL DE REGISTRO / EDICIÓN CON PESTAÑAS INTERNAS ────────────── */
const showAddSportModal = ref(false)
const savingSport = ref(false)
const modalActiveTab = ref('general') // 'general' | 'school' | 'stats'

const sportForm = reactive({
  name: '',
  category: 'General',
  iconFile: null,
  rules: '',
  school_id: '',
  active: true,
  statDefinitions: []
})

const tempStatDef = reactive({ name: '', code: '', description: '', data_type: 'conteo' })

function resetSportForm() {
  sportForm.name = ''
  sportForm.category = 'General'
  sportForm.iconName = 'Trophy'
  sportForm.rules = ''
  sportForm.school_id = schoolsList.value[0]?.id || ''
  sportForm.active = true
  sportForm.statDefinitions = []
  modalActiveTab.value = 'general'
}

function openAddSportModal() {
  resetSportForm()
  showAddSportModal.value = true
}

function closeAddSportModal() {
  showAddSportModal.value = false
}

function addModalStatDefinition() {
  if (!tempStatDef.name.trim()) return
  sportForm.statDefinitions.push({
    name: tempStatDef.name.trim(),
    code: tempStatDef.code.trim().toUpperCase() || 'STAT',
    description: tempStatDef.description.trim() || 'Sin descripción',
    data_type: tempStatDef.data_type
  })
  tempStatDef.name = ''
  tempStatDef.code = ''
  tempStatDef.description = ''
  tempStatDef.data_type = 'conteo'
}

function removeModalStatDefinition(index) {
  sportForm.statDefinitions.splice(index, 1)
}

async function submitSport() {
  if (!sportForm.name.trim()) return
  savingSport.value = true

  try {
    const formData = new FormData()
    formData.append('name', sportForm.name.trim())
    formData.append('category', sportForm.category)

    if (!isGlobalAdmin.value && sportForm.school_id) {
      formData.append('school_id', sportForm.school_id)
    }

    formData.append('active', sportForm.active ? 1 : 0)
    formData.append('rules', sportForm.rules.trim() || 'Sin reglas especificadas')

    formData.append('statDefinitions', JSON.stringify(sportForm.statDefinitions))

    if (sportForm.iconFile) {
      formData.append('icon_path', sportForm.iconFile)
    }

    const { data, error } = await useApi('sports').post(formData).json()

    if (error.value) {
      console.error("Errores de validación:", error.value)
      return
    }

    if (data.value?.data) {
      sportsList.value.unshift(data.value.data)
      closeAddSportModal()
    }
  } finally {
    savingSport.value = false
  }
}

const selectedSport = ref(null)
const activeDetailTab = ref('details') // 'details' | 'matches' | 'teams' | 'live' | 'standings' | 'definitions'

const sportTeams = ref([])
const sportMatches = ref([])
const standings = ref([])
const liveLogs = ref([])
const statDefinitions = ref([])

const loadingTeams = ref(false)
const loadingMatches = ref(false)
const loadingStandings = ref(false)
const loadingDefinitions = ref(false)

async function fetchSportTeams(id) {
  loadingTeams.value = true
  try {
    const { data } = await useApi(`sports/${id}/teams`).get().json()
    sportTeams.value = data.value?.data || []
  } finally {
    loadingTeams.value = false
  }
}

async function fetchSportMatches(id) {
  loadingMatches.value = true
  try {
    const { data } = await useApi(`sports/${id}/matches`).get().json()
    sportMatches.value = data.value?.data || []
  } finally {
    loadingMatches.value = false
  }
}

async function fetchStandings(id) {
  loadingStandings.value = true
  try {
    const { data } = await useApi(`sports/${id}/standings`).get().json()
    standings.value = data.value?.data || []
  } finally {
    loadingStandings.value = false
  }
}

async function fetchStatDefinitions(id) {
  loadingDefinitions.value = true
  try {
    const { data } = await useApi(`sports/${id}/stat-definitions`).get().json()
    statDefinitions.value = data.value?.data || [
      { id: 1, name: 'Goles / Puntos a Favor', code: 'GF', description: 'Total de anotaciones realizadas en el torneo.' },
      { id: 2, name: 'Goles / Puntos en Contra', code: 'GC', description: 'Total de anotaciones recibidas.' }
    ]
  } finally {
    loadingDefinitions.value = false
  }
}

function selectSport(sport) {
  selectedSport.value = sport
  activeDetailTab.value = 'details'
  liveLogs.value = []
  liveEvent.matchId = ''
  fetchSportTeams(sport.id)
  fetchSportMatches(sport.id)
  fetchStandings(sport.id)
  fetchStatDefinitions(sport.id)
}

function closeDetail() {
  selectedSport.value = null
  sportTeams.value = []
  sportMatches.value = []
  standings.value = []
  liveLogs.value = []
  statDefinitions.value = []
}

/* ── TAB: DEFINICIONES ESTADÍSTICAS ────────────────────────────────── */
const newStatDef = reactive({ name: '', code: '', description: '', data_type: 'conteo' })
const savingStatDef = ref(false)

async function addStatDefinition() {
  if (!newStatDef.name.trim() || !selectedSport.value) return
  savingStatDef.value = true
  try {
    const payload = {
      name: newStatDef.name.trim(),
      code: newStatDef.code.trim().toUpperCase() || 'STAT',
      description: newStatDef.description.trim() || 'Sin descripción',
      data_type: newStatDef.data_type
    }
    const { data, error } = await useApi(`sports/${selectedSport.value.id}/stat-definitions`).post(payload).json()
    const created = (!error.value && data.value?.data) ? data.value.data : { ...payload, id: 'temp_' + Date.now() }

    statDefinitions.value.push(created)
    newStatDef.name = ''
    newStatDef.code = ''
    newStatDef.description = ''
    newStatDef.data_type = 'conteo'
  } finally {
    savingStatDef.value = false
  }
}

/* ── TAB: EQUIPOS INSCRITOS ────────────────────────────────────────── */
const newTeam = reactive({
  name: '',
  coach_teacher_id: '',
  iconFile: null
})
const savingTeam = ref(false)

function handleTeamIconUpload(event) {
  const file = event.target.files[0]
  if (file) {
    const validTypes = ['image/svg+xml', 'image/webp', 'image/png', 'image/jpeg']
    if (!validTypes.includes(file.type)) {
      alert('Por favor, selecciona un formato de imagen válido (SVG, WebP, PNG, JPG).')
      return
    }
    newTeam.iconFile = file
  }
}

async function addTeam() {
  if (!newTeam.name.trim() || !selectedSport.value) return
  savingTeam.value = true

  try {
    const formData = new FormData()
    formData.append('name', newTeam.name.trim())
    formData.append('sport_id', selectedSport.value.id)

    if (newTeam.coach_teacher_id) {
      formData.append('coach_teacher_id', newTeam.coach_teacher_id)
    }

    if (newTeam.iconFile) {
      formData.append('icon_path', newTeam.iconFile)
    }

    const { data, error } = await useApi(`sports/${selectedSport.value.id}/teams`).post(formData).json()

    if (error.value) {
      console.error("Error al registrar equipo:", error.value)
      return
    }

    const created = data.value?.data || {
      id: 'temp_' + Date.now(),
      name: newTeam.name,
      coach: 'Profesor Asignado'
    }

    sportTeams.value.push(created)
    selectedSport.value.teamsCount = (selectedSport.value.teamsCount || 0) + 1

    newTeam.name = ''
    newTeam.coach_teacher_id = ''
    newTeam.iconFile = null
  } finally {
    savingTeam.value = false
  }
}

/* ── TAB: PRÓXIMOS PARTIDOS ────────────────────────────────────────── */
const newMatch = reactive({
  educational_level_id: '',
  stage_id: '',
  event_date: '',
  is_live: false,
  status: 'scheduled'
})
const savingMatch = ref(false)

async function addMatch() {
  if (!newMatch.educational_level_id || !newMatch.stage_id || !newMatch.event_date || !selectedSport.value) return
  savingMatch.value = true
  try {
    const payload = { ...newMatch }
    const { data, error } = await useApi(`sports/${selectedSport.value.id}/matches`).post(payload).json()

    if (error.value) {
      console.error("Error al guardar partido:", error.value)
      return
    }

    const created = data.value?.data || { ...payload, id: 'temp_' + Date.now() }

    sportMatches.value.unshift(created)
    selectedSport.value.matchesCount = (selectedSport.value.matchesCount || 0) + 1

    newMatch.educational_level_id = ''
    newMatch.stage_id = ''
    newMatch.event_date = ''
    newMatch.is_live = false
  } finally {
    savingMatch.value = false
  }
}

/* ── TAB: ESTADÍSTICAS EN VIVO ─────────────────────────────────────── */
const liveEvent = reactive({ matchId: '', team: '', player: '', type: 'gol' })
const savingLiveEvent = ref(false)

async function recordLiveStat() {
  if (!liveEvent.team.trim() || !liveEvent.player.trim() || !selectedSport.value) return
  savingLiveEvent.value = true
  try {
    const payload = {
      match_id: liveEvent.matchId || null,
      team: liveEvent.team.trim(),
      player: liveEvent.player.trim(),
      type: liveEvent.type,
    }
    const { data, error } = await useApi(`sports/${selectedSport.value.id}/live-events`).post(payload).json()
    const created = (!error.value && data.value?.data) ? data.value.data : payload

    liveLogs.value.unshift({
      id: Date.now(),
      text: `${created.type.toUpperCase()} · ${created.player} (${created.team})`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    })
    liveEvent.player = ''
  } finally {
    savingLiveEvent.value = false
  }
}

async function refreshStandings() {
  if (selectedSport.value) await fetchStandings(selectedSport.value.id)
}

function handleImageUpload(event) {
  const file = event.target.files[0]
  if (file) {
    const validTypes = ['image/svg+xml', 'image/webp', 'image/png', 'image/jpeg']
    if (!validTypes.includes(file.type)) {
      alert('Por favor, selecciona un archivo de imagen válido (SVG, WebP, PNG, JPG).')
      return
    }

    selectedImagePreview.value = URL.createObjectURL(file)
  }
}
</script>

<template>
  <div class="cards-container-wrapper">
    <div v-if="!selectedSport" class="students-page">
      <header class="page-header">
        <div>
          <p class="page-eyebrow">Módulo Deportivo</p>
          <h1 class="page-title">Gestión de Deportes</h1>
        </div>
        <button class="btn-blue" @click="openAddSportModal">
          <Plus :size="18" /> Registrar Deporte
        </button>
      </header>

      <div v-if="sportsList.length > 0" class="list-toolbar">
        <div class="toolbar-left-actions">
          <div class="search-wrap">
            <Search class="search-icon" :size="16" />
            <input v-model="search" type="text" class="field-input search-input" placeholder="Buscar deporte, escuela o categoría..." />
          </div>
        </div>
        <span class="list-count">{{ filteredSports.length }} deporte(s)</span>
      </div>

      <div v-if="loadingSports" class="list-state">
        <Loader2 class="spin" :size="20" /> Cargando deportes...
      </div>

      <section v-else-if="sportsList.length === 0" class="empty-state-block">
        <div class="empty-icon-wrap">
          <CircleOff :size="40" class="text-slate-400" />
        </div>
        <h3>No hay deportes registrados</h3>
        <p>Registra tu primera disciplina para comenzar a gestionar equipos, partidos y estadísticas.</p>
        <button class="btn-blue" @click="openAddSportModal">
          <Plus :size="16" /> Registrar Primer Deporte
        </button>
      </section>

      <div v-else-if="filteredSports.length === 0" class="list-state">
        No se encontraron deportes que coincidan con tu búsqueda.
      </div>

      <section v-else class="sports-grid">
        <article
            v-for="sport in filteredSports"
            :key="sport.id"
            class="sport-card"
            @click="selectSport(sport)"
        >
          <div class="sport-card__head">
            <div class="sport-icon-wrapper">
              <component :is="iconFor(sport.iconName)" :size="24" />
            </div>
            <div class="sport-card-badges">
              <span class="category-badge badge-info">{{ sport.category }}</span>
              <span class="status-pill" :class="sport.active !== false ? 'status-active' : 'status-draft'">
                {{ sport.active !== false ? 'Activo' : 'Inactivo' }}
              </span>
            </div>
          </div>

          <h3 class="sport-name">{{ sport.name }}</h3>
          <p class="sport-school"><School :size="13" /> {{ sport.schoolName || 'Escuela Principal' }}</p>
          <p class="sport-rules">{{ sport.rules }}</p>

          <footer class="sport-card__foot">
            <span class="stat-pill"><Users :size="13" /> {{ sport.teamsCount || 0 }} equipos</span>
            <span class="stat-pill"><Calendar :size="13" /> {{ sport.matchesCount || 0 }} partidos</span>
          </footer>
        </article>
      </section>
    </div>

    <div v-else class="students-page">
      <header class="page-header">
        <div>
          <button class="btn-back" @click="closeDetail">
            <ArrowLeft :size="16" /> Volver a Deportes
          </button>
          <div class="sport-title-row">
            <div class="sport-icon-wrapper sport-icon-wrapper--lg">
              <component :is="iconFor(selectedSport.iconName)" :size="28" />
            </div>
            <div>
              <h1 class="page-title">{{ selectedSport.name }}</h1>
              <span class="sport-title-sub"><School :size="13" /> {{ selectedSport.schoolName }} · {{ selectedSport.category }}</span>
            </div>
          </div>
        </div>
      </header>

      <nav class="modal-tabs--equidistant">
        <button class="tab-link" :class="{ 'tab-link--active': activeDetailTab === 'details' }" @click="activeDetailTab = 'details'">
          <Trophy :size="16" /> Info y Escuela
        </button>
        <button class="tab-link" :class="{ 'tab-link--active': activeDetailTab === 'matches' }" @click="activeDetailTab = 'matches'">
          <Calendar :size="16" /> Próximos Partidos
        </button>
        <button class="tab-link" :class="{ 'tab-link--active': activeDetailTab === 'teams' }" @click="activeDetailTab = 'teams'">
          <Users :size="16" /> Equipos Inscritos
        </button>
        <button class="tab-link" :class="{ 'tab-link--active': activeDetailTab === 'live' }" @click="activeDetailTab = 'live'">
          <Radio :size="16" /> En Vivo
        </button>
        <button class="tab-link" :class="{ 'tab-link--active': activeDetailTab === 'standings' }" @click="activeDetailTab = 'standings'">
          <Award :size="16" /> Tabla General
        </button>
        <button class="tab-link" :class="{ 'tab-link--active': activeDetailTab === 'definitions' }" @click="activeDetailTab = 'definitions'">
          <BarChart2 :size="16" /> Definiciones Estadísticas
        </button>
      </nav>

      <!-- TAB: DATOS DEL DEPORTE Y ESCUELA -->
      <section v-if="activeDetailTab === 'details'" class="tab-pane">
        <h3>Información General de la Disciplina</h3>
        <div class="details-grid">
          <div class="detail-box">
            <span class="detail-label">Nombre del Deporte</span>
            <span class="detail-value">{{ selectedSport.name }}</span>
          </div>
          <div class="detail-box">
            <span class="detail-label">Institución / Escuela</span>
            <span class="detail-value"><School :size="15" /> {{ selectedSport.schoolName }}</span>
          </div>
          <div class="detail-box">
            <span class="detail-label">Categoría</span>
            <span class="detail-value">{{ selectedSport.category }}</span>
          </div>
          <div class="detail-box">
            <span class="detail-label">Estado</span>
            <span class="detail-value">
              <span class="status-pill" :class="selectedSport.active !== false ? 'status-active' : 'status-draft'">
                {{ selectedSport.active !== false ? 'Activo' : 'Inactivo' }}
              </span>
            </span>
          </div>
          <div class="detail-box detail-box--full">
            <span class="detail-label">Reglas y Consideraciones</span>
            <span class="detail-value">{{ selectedSport.rules }}</span>
          </div>
        </div>
      </section>

      <!-- TAB: DEFINICIONES ESTADÍSTICAS -->
      <section v-if="activeDetailTab === 'definitions'" class="tab-pane">
        <div class="pane-header">
          <h3>Métricas y Parámetros Estadísticos</h3>
        </div>
        <form class="select-add-group form-row-wrap" @submit.prevent="addStatDefinition">
          <input v-model="newStatDef.name" type="text" class="field-input select-flex" placeholder="Nombre de la estadística (Ej. Tiros de Esquina)" required />
          <input v-model="newStatDef.code" type="text" class="field-input" style="width: 110px;" placeholder="Código (TE)" />
          <select v-model="newStatDef.data_type" class="field-input" style="width: 140px;">
            <option value="conteo">Conteo</option>
            <option value="tiempo">Tiempo</option>
            <option value="texto">Texto</option>
          </select>
          <input v-model="newStatDef.description" type="text" class="field-input select-flex" placeholder="Descripción breve..." />
          <button type="submit" class="btn-add-teacher" :disabled="savingStatDef">
            <Loader2 v-if="savingStatDef" :size="14" class="spin" />
            <Plus v-else :size="14" />
            Añadir Métrica
          </button>
        </form>

        <div v-if="loadingDefinitions" class="list-state"><Loader2 class="spin" :size="18" /> Cargando definiciones...</div>
        <div v-else-if="statDefinitions.length === 0" class="list-state">No hay definiciones estadísticas configuradas.</div>
        <div v-else class="definitions-list">
          <div v-for="st in statDefinitions" :key="st.id" class="match-item">
            <div class="match-teams">
              <span class="status-pill status-draft">{{ st.code }}</span>
              <strong>{{ st.name }}</strong>
              <span class="category-badge badge-info" style="margin-left: 8px;">{{ st.data_type || 'conteo' }}</span>
            </div>
            <div class="match-info">
              <span>{{ st.description }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- TAB: PRÓXIMOS PARTIDOS -->
      <section v-if="activeDetailTab === 'matches'" class="tab-pane">
        <form class="select-add-group form-row-wrap" @submit.prevent="addMatch">
          <select v-model="newMatch.educational_level_id" class="field-input" required>
            <option value="" disabled>Seleccionar Nivel Educativo</option>
            <option v-for="level in educationalLevelsList" :key="level.id" :value="level.id">
              {{ level.name }}
            </option>
          </select>

          <select v-model="newMatch.stage_id" class="field-input" required>
            <option value="" disabled>Seleccionar Fase / Etapa</option>
            <option v-for="stage in stagesList" :key="stage.id" :value="stage.id">
              {{ stage.name }}
            </option>
          </select>

          <input v-model="newMatch.event_date" type="datetime-local" class="field-input" required />

          <button type="submit" class="btn-add-teacher" :disabled="savingMatch">
            <Loader2 v-if="savingMatch" :size="14" class="spin" />
            <Plus v-else :size="14" />
            Agendar Partido
          </button>
        </form>

        <div v-if="loadingMatches" class="list-state"><Loader2 class="spin" :size="18" /> Cargando partidos...</div>
        <div v-else-if="sportMatches.length === 0" class="list-state">No hay partidos agendados todavía.</div>
        <div v-else class="matches-list">
          <div v-for="m in sportMatches" :key="m.id" class="match-item">
            <div class="match-teams">
              <strong>Nivel ID: {{ m.educational_level_id }}</strong>
              <span class="vs">·</span>
              <strong>Fase ID: {{ m.stage_id }}</strong>
            </div>
            <div class="match-info">
              <span><Calendar :size="12" /> {{ m.event_date || 'Fecha por definir' }}</span>
              <span class="status-pill status-draft">{{ m.status }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- TAB: EQUIPOS INSCRITOS -->
      <section v-if="activeDetailTab === 'teams'" class="tab-pane">
        <form class="select-add-group form-row-wrap" @submit.prevent="addTeam">
          <input v-model="newTeam.name" type="text" class="field-input select-flex" placeholder="Nombre del equipo..." required />

          <select v-model="newTeam.coach_teacher_id" class="field-input" style="width: 220px;">
            <option value="">Seleccionar Entrenador (Opcional)</option>
            <option v-for="teacher in teachersList" :key="teacher.id" :value="teacher.id">
              {{ teacher.name }} {{ teacher.last_name ?? '' }}
            </option>
          </select>

          <div class="field-input-file-wrapper" style="display: flex; align-items: center; gap: 8px;">
            <label class="field-label text-xs" style="margin: 0;">Logo:</label>
            <input type="file" @change="handleTeamIconUpload" class="field-input text-xs" accept="image/svg+xml,image/webp,image/png,image/jpeg" />
          </div>

          <button type="submit" class="btn-add-teacher" :disabled="savingTeam">
            <Loader2 v-if="savingTeam" :size="14" class="spin" />
            <Plus v-else :size="14" />
            Agregar Equipo
          </button>
        </form>

        <div v-if="loadingTeams" class="list-state"><Loader2 class="spin" :size="18" /> Cargando equipos...</div>
        <div v-else-if="sportTeams.length === 0" class="list-state">Aún no hay equipos inscritos en este deporte.</div>
        <div v-else class="teams-grid">
          <div v-for="team in sportTeams" :key="team.id" class="team-card">
            <div class="team-avatar">
              <img v-if="team.icon_path" :src="team.icon_path" alt="Logo" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%;" />
              <span v-else>{{ team.name.charAt(0) }}</span>
            </div>
            <div>
              <h4>{{ team.name }}</h4>
              <p>Director Técnico: {{ team.coach?.name || team.coach || 'Por asignar' }}</p>
            </div>
          </div>
        </div>
      </section>

      <!-- TAB: ESTADÍSTICAS EN VIVO -->
      <section v-if="activeDetailTab === 'live'" class="tab-pane">
        <div class="pane-header">
          <h3>Registro de Eventos en Vivo</h3>
        </div>
        <form class="select-add-group form-row-wrap" @submit.prevent="recordLiveStat">
          <select v-model="liveEvent.matchId" class="field-input select-flex">
            <option value="">Seleccionar Partido (Opcional)</option>
            <option v-for="m in sportMatches" :key="m.id" :value="m.id">
              {{ m.home }} vs {{ m.away }}
            </option>
          </select>
          <input v-model="liveEvent.team" type="text" class="field-input" placeholder="Equipo..." required />
          <input v-model="liveEvent.player" type="text" class="field-input" placeholder="Jugador..." required />
          <select v-model="liveEvent.type" class="field-input" style="width: 150px;">
            <option value="gol">Gol</option>
            <option value="asistencia">Asistencia</option>
            <option value="falta">Falta</option>
            <option value="tarjeta amarilla">Tarjeta Amarilla</option>
            <option value="tarjeta roja">Tarjeta Roja</option>
          </select>
          <button type="submit" class="btn-add-teacher" :disabled="savingLiveEvent">
            <Loader2 v-if="savingLiveEvent" :size="14" class="spin" />
            <Radio v-else :size="14" />
            Registrar Evento
          </button>
        </form>

        <div v-if="liveLogs.length === 0" class="list-state">
          No hay eventos registrados en esta sesión en vivo.
        </div>
        <div v-else class="definitions-list">
          <div v-for="log in liveLogs" :key="log.id" class="match-item">
            <div class="match-teams">
              <Radio :size="15" class="text-rose-500 spin" />
              <strong>{{ log.text }}</strong>
            </div>
            <div class="match-info">
              <span class="status-pill status-active">{{ log.time }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- TAB: TABLA GENERAL / RANKINGS -->
      <section v-if="activeDetailTab === 'standings'" class="tab-pane">
        <div class="pane-header">
          <h3>Clasificación General</h3>
          <button class="btn-filter" @click="refreshStandings">
            <Loader2 v-if="loadingStandings" :size="14" class="spin" />
            <span v-else>Actualizar</span>
          </button>
        </div>

        <div v-if="loadingStandings" class="list-state"><Loader2 class="spin" :size="18" /> Cargando clasificación...</div>
        <div v-else-if="standings.length === 0" class="list-state">Aún no hay datos de clasificación para este deporte.</div>
        <div v-else class="data-table-wrap">
          <table class="data-table">
            <thead>
            <tr><th>Pos.</th><th>Equipo</th><th>PJ</th><th>PG</th><th>PE</th><th>PP</th><th>Pts</th></tr>
            </thead>
            <tbody>
            <tr v-for="(s, index) in standings" :key="s.id || index">
              <td><strong>#{{ index + 1 }}</strong></td>
              <td>{{ s.team }}</td>
              <td>{{ s.pj }}</td>
              <td>{{ s.pg }}</td>
              <td>{{ s.pe }}</td>
              <td>{{ s.pp }}</td>
              <td><strong>{{ s.pts }}</strong></td>
            </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <!-- Modal de registro-->
    <div v-if="showAddSportModal" class="modal-overlay" @click.self="closeAddSportModal">
      <div class="modal-card" style="max-width: 620px;">
        <header class="modal-header">
          <div>
            <h2 class="modal-title">Registrar Nuevo Deporte</h2>
            <p class="modal-subtitle">Define los datos generales, la institución asignada y sus métricas.</p>
          </div>
          <button class="icon-close" @click="closeAddSportModal">
            <X :size="18" />
          </button>
        </header>

        <!-- Tabs internos del Modal -->
        <nav class="modal-tabs--equidistant" style="padding: 0 1.5rem; margin-top: 1rem;">
          <button class="tab-link" :class="{ 'tab-link--active': modalActiveTab === 'general' }" @click="modalActiveTab = 'general'">
            <Trophy :size="15" /> Deporte
          </button>
          <button class="tab-link" :class="{ 'tab-link--active': modalActiveTab === 'stats' }" @click="modalActiveTab = 'stats'">
            <BarChart2 :size="15" /> Estadísticas
          </button>
        </nav>

        <div class="modal-body" style="padding-top: 1.25rem;">
          <form id="sportForm" @submit.prevent="submitSport">

            <!-- PESTAÑA 1: DATOS GENERALES DEL DEPORTE -->
            <div v-show="modalActiveTab === 'general'" class="form-grid">
              <div class="field field--full">
                <label class="field-label">Nombre de la disciplina <span class="req">*</span></label>
                <input v-model="sportForm.name" type="text" class="field-input" placeholder="Ej. Voleibol de Playa" required />
              </div>

              <div class="field">
                <label class="field-label">Categoría</label>
                <select v-model="sportForm.category" class="field-input">
                  <option v-for="c in sportCategories" :key="c" :value="c">{{ c }}</option>
                </select>
              </div>

              <div class="field field--full">
                <label class="field-label">Ícono o Imagen</label>
                <div class="upload-container" style="display: flex; align-items: center; gap: 1rem;">
                  <label class="btn-filter" style="cursor: pointer; display: inline-flex; align-items: center; gap: 6px; margin: 0;">
                    <ImageIcon :size="16" /> Seleccionar Archivo
                    <input type="file" class="field-input" style="display: none;" accept=".svg,.webp,.png,.jpg,.jpeg" @change="handleImageUpload" />
                  </label>
                  <span v-if="sportForm.iconFile" style="font-size: 13px; color: #0c1e3d; font-weight: 500;">
                    {{ sportForm.iconFile.name }}
                  </span>
                  <span v-else style="font-size: 13px; color: #64748b;">Ningún archivo seleccionado</span>
                </div>
                <div v-if="selectedImagePreview" style="margin-top: 10px;">
                  <img :src="selectedImagePreview" alt="Vista previa del ícono" style="width: 48px; height: 48px; object-fit: contain; border-radius: 8px; border: 1px solid #d8e2ed; background: #f8fafc; padding: 4px;" />
                </div>
              </div>

              <div class="field field--full">
                <label class="field-label">Reglas y definición corta</label>
                <textarea
                    v-model="sportForm.rules"
                    class="field-input textarea-input"
                    placeholder="Ej. Formato de 6 vs 6 jugadores, sets a 25 puntos..."
                ></textarea>
              </div>
            </div>

            <div v-if="isGlobalAdmin" class="field field--full">
              <label class="field-label">Escuela / Institución Asignada <span class="req">*</span></label>
              <select v-model="sportForm.school_id" class="field-input" required>
                <option value="" disabled>Selecciona una escuela...</option>
                <option v-for="sc in schoolsList" :key="sc.id" :value="sc.id">{{ sc.name }}</option>
              </select>
            </div>

            <div class="field field--full" style="margin-top: 0.5rem;">
              <label class="field-label">Estado Operativo</label>
              <div class="switch-container">
                <label class="switch">
                  <input type="checkbox" v-model="sportForm.active" />
                  <span class="slider round"></span>
                </label>
                <span class="switch-label">{{ sportForm.active ? 'Activo' : 'En desarrollo' }}</span>
              </div>
            </div>

            <!-- PESTAÑA 2: DEFINICIONES ESTADÍSTICAS INICIALES -->
            <div v-show="modalActiveTab === 'stats'" class="form-grid">
              <div class="field field--full">
                <label class="field-label">Agregar Métrica Inicial</label>
                <div class="select-add-group form-row-wrap" style="align-items: flex-end;">
                  <input v-model="tempStatDef.name" type="text" class="field-input select-flex" placeholder="Nombre (Ej. Tiros de Esquina)" />
                  <input v-model="tempStatDef.code" type="text" class="field-input" style="width: 90px;" placeholder="Código" />
                  <select v-model="tempStatDef.data_type" class="field-input" style="width: 120px;">
                    <option value="conteo">Conteo</option>
                    <option value="tiempo">Tiempo</option>
                    <option value="texto">Texto</option>
                  </select>
                  <button type="button" class="btn-add-teacher" @click="addModalStatDefinition">
                    <Plus :size="14" /> Añadir
                  </button>
                </div>
              </div>

              <div class="field field--full">
                <label class="field-label">Métricas Configurados para este Deporte ({{ sportForm.statDefinitions.length }})</label>
                <div class="definitions-list" style="max-height: 180px; overflow-y: auto;">
                  <div v-if="sportForm.statDefinitions.length === 0" class="empty-log" style="padding: 10px;">No hay métricas añadidas.</div>
                  <div v-for="(st, idx) in sportForm.statDefinitions" :key="idx" class="match-item" style="padding: 8px 12px;">
                    <div class="match-teams">
                      <span class="status-pill status-draft">{{ st.code }}</span>
                      <strong>{{ st.name }}</strong>
                      <span class="category-badge badge-info" style="margin-left: 6px;">{{ st.data_type }}</span>
                    </div>
                    <button type="button" class="icon-close" @click="removeModalStatDefinition(idx)">
                      <X :size="14" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

          </form>
        </div>

        <footer class="modal-footer">
          <button type="button" class="btn-filter" @click="closeAddSportModal">Cancelar</button>
          <button type="submit" form="sportForm" class="btn-blue" :disabled="savingSport">
            <Loader2 v-if="savingSport" :size="16" class="spin" />
            <Save v-else :size="16" />
            Guardar Deporte
          </button>
        </footer>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Estilos adicionales para los detalles y escuela */
.sport-school {
  font-size: 12px;
  color: #475569;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 4px;
}

.details-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.detail-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-box--full {
  grid-column: 1 / -1;
}

.detail-label {
  font-size: 11.5px;
  font-weight: 600;
  color: #64748b;
  text-transform: uppercase;
}

.detail-value {
  font-size: 14px;
  color: #0c1e3d;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 6px;
}

/* Resto de estilos se mantienen idénticos */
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

.students-page {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding-bottom: 1rem;
}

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

.category-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 20px;
  text-transform: uppercase;
}

.badge-info { background: #e0f2fe; color: #0284c7; }

.status-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
}

.status-pill.status-draft { background-color: #fef3c7; color: #b45309; }

.field-label {
  font-size: 12px;
  font-weight: 500;
  color: #0C1E3D;
  margin-bottom: 6px;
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

.textarea-input {
  height: 75px;
  padding: 8px 12px;
  resize: vertical;
}

select.field-input {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%234A6FA5' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  padding-right: 32px;
  cursor: pointer;
}

.req { color: #C9A84C; }

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem 1.25rem;
}

.form-row-wrap {
  flex-wrap: wrap;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.field--full {
  grid-column: 1 / -1;
}

.list-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.toolbar-left-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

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

.list-count {
  font-size: 12px;
  color: #64748b;
  white-space: nowrap;
}

.list-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 3rem 1rem;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
  color: #64748b;
  font-size: 14px;
}

.spin {
  animation: spin .8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.empty-state-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 3.5rem 2rem;
  background: rgba(248, 250, 252, 0.6);
  border: 2px dashed #D8E2ED;
  border-radius: 16px;
  text-align: center;
}

.empty-icon-wrap {
  width: 68px;
  height: 68px;
  background: #EEF2F8;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 1rem;
}

.empty-state-block h3 {
  margin: 0 0 0.4rem;
  font-weight: 700;
  color: #0c1e3d;
  font-size: 1.05rem;
}

.empty-state-block p {
  color: #64748b;
  max-width: 380px;
  margin: 0 0 1.25rem;
  font-size: 13px;
}

.sports-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 1.25rem;
}

.sport-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1.25rem;
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.sport-card:hover {
  transform: translateY(-3px);
  border-color: #2563eb;
  box-shadow: 0 10px 25px -5px rgba(37, 99, 235, 0.12);
}

.sport-card__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.sport-icon-wrapper {
  width: 46px;
  height: 46px;
  background: #eff6ff;
  color: #2563eb;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.sport-icon-wrapper--lg {
  width: 56px;
  height: 56px;
}

.sport-name {
  font-size: 1.15rem;
  font-weight: 700;
  color: #0c1e3d;
  margin: 0;
}

.sport-rules {
  font-size: 12.5px;
  color: #64748b;
  margin: 0;
  flex-grow: 1;
  line-height: 1.5;
}

.sport-card__foot {
  display: flex;
  gap: 12px;
  border-top: 1px solid #f1f5f9;
  padding-top: 0.65rem;
  flex-wrap: wrap;
}

.stat-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: #475569;
  font-weight: 600;
}

.btn-back {
  background: none;
  border: none;
  color: #4A6FA5;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 0.85rem;
  font-size: 12.5px;
  padding: 0;
}

.btn-back:hover { color: #2563eb; }

.sport-title-row {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.sport-title-sub {
  font-size: 12.5px;
  color: #64748b;
  display: flex;
  align-items: center;
  gap: 4px;
}

.modal-tabs--equidistant {
  display: flex;
  width: 100%;
  padding: 4px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(216, 226, 237, 0.7);
  overflow-x: auto;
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
  white-space: nowrap;
  transition: all 0.2s ease;
}

.modal-tabs--equidistant .tab-link--active {
  background: rgba(255, 255, 255, 0.9);
  color: #244d8a;
  font-weight: 600;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
}

.tab-pane {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.pane-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pane-header h3 {
  margin: 0;
  font-size: 1rem;
  color: #0c1e3d;
}

.select-add-group {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  flex-wrap: wrap;
}

.select-flex { flex: 1; min-width: 160px; }

.btn-add-teacher {
  height: 42px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1.5px solid #4A6FA5;
  background-color: #EEF2F8;
  color: #0C1E3D;
  font-size: 13px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
}

.btn-add-teacher:hover:not(:disabled) {
  background-color: #2563EB;
  color: #FFFFFF;
  border-color: #2563EB;
}

.btn-add-teacher:disabled { opacity: .6; cursor: not-allowed; }

.matches-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.match-item {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 12px 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.match-teams {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  color: #0c1e3d;
}

.vs { color: #94a3b8; font-size: 11px; font-weight: 700; }

.match-info {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: #64748b;
}

.teams-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}

.team-card {
  display: flex;
  align-items: center;
  gap: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px;
}

.team-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #244D8A;
  color: #fff;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.team-card h4 {
  margin: 0;
  font-size: 13.5px;
  color: #0c1e3d;
}

.team-card p {
  margin: 2px 0 0;
  font-size: 11.5px;
  color: #64748b;
}

.live-form-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr) auto;
  gap: 10px;
  align-items: end;
}

.live-timeline h4 {
  font-size: 13px;
  color: #0c1e3d;
  margin: 0 0 8px;
}

.empty-log {
  font-size: 12.5px;
  color: #94a3b8;
  padding: 12px;
  border: 1px dashed #cbd5e1;
  border-radius: 8px;
  text-align: center;
}

.log-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 260px;
  overflow-y: auto;
}

.log-item {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 12.5px;
}

.log-time {
  font-weight: 700;
  color: #2563eb;
  font-size: 11px;
  flex-shrink: 0;
}

.log-text { color: #334155; }

.data-table-wrap {
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  overflow: hidden;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
}

.data-table th {
  background: #f8fafc;
  color: #0c1e3d;
  font-weight: 700;
  text-align: left;
  padding: 10px 14px;
  border-bottom: 1px solid #e2e8f0;
}

.data-table td {
  padding: 10px 14px;
  border-bottom: 1px solid #f1f5f9;
  color: #334155;
}

.data-table tr:last-child td { border-bottom: none; }
.data-table tr:hover td { background-color: #f8fafc; }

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

.btn-blue:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.48);
}

.btn-blue:disabled { opacity: .6; cursor: not-allowed; }

.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.5);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.modal-card {
  background: #ffffff;
  border-radius: 16px;
  width: 100%;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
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
  font-size: 1.15rem;
  color: #0c1e3d;
  font-weight: 700;
}

.modal-subtitle {
  margin: 2px 0 0;
  font-size: 12px;
  color: #64748b;
}

.icon-close {
  background: none;
  border: none;
  color: #64748b;
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
}

.icon-close:hover { background: #f1f5f9; color: #0c1e3d; }

.modal-body {
  padding: 1.5rem;
  overflow-y: auto;
  max-height: 70vh;
}

.modal-footer {
  padding: 1rem 1.5rem;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.btn-filter {
  height: 42px;
  padding: 0 16px;
  border-radius: 8px;
  border: 1.5px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.btn-filter:hover { background: #f1f5f9; }

/* Estilos adicionales para switch y organización */
.sport-card-badges {
  display: flex;
  gap: 6px;
  align-items: center;
}

.status-active {
  background-color: #dcfce7;
  color: #15803d;
}

.sport-school {
  font-size: 12px;
  color: #475569;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 4px;
}

.details-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.detail-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-box--full {
  grid-column: 1 / -1;
}

.detail-label {
  font-size: 11.5px;
  font-weight: 600;
  color: #64748b;
  text-transform: uppercase;
}

.detail-value {
  font-size: 14px;
  color: #0c1e3d;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 6px;
}

/* Switch Styles */
.switch-container {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 0;
}

.switch {
  position: relative;
  display: inline-block;
  width: 48px;
  height: 24px;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  cursor: pointer;
  top: 0; left: 0; right: 0; bottom: 0;
  background-color: #cbd5e1;
  transition: .3s;
  border-radius: 24px;
}

.slider:before {
  position: absolute;
  content: "";
  height: 18px;
  width: 18px;
  left: 3px;
  bottom: 3px;
  background-color: white;
  transition: .3s;
  border-radius: 50%;
}

input:checked + .slider {
  background-color: #0284c7;
}

input:checked + .slider:before {
  transform: translateX(24px);
}

.switch-label {
  font-size: 13.5px;
  color: #0c1e3d;
  font-weight: 500;
}

/* Resto de estilos base */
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

.students-page {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding-bottom: 1rem;
}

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

.category-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 20px;
  text-transform: uppercase;
}

.badge-info { background: #e0f2fe; color: #0284c7; }

.status-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
}

.status-pill.status-draft { background-color: #fef3c7; color: #b45309; }

.field-label {
  font-size: 12px;
  font-weight: 500;
  color: #0C1E3D;
  margin-bottom: 6px;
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

.textarea-input {
  height: 75px;
  padding: 8px 12px;
  resize: vertical;
}

select.field-input {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%234A6FA5' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  padding-right: 32px;
  cursor: pointer;
}

.req { color: #C9A84C; }

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem 1.25rem;
}

.form-row-wrap {
  flex-wrap: wrap;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.field--full {
  grid-column: 1 / -1;
}

.list-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.toolbar-left-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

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

.sport-card-badges {
  display: flex;
  gap: 6px;
  align-items: center;
}

.status-active {
  background-color: #dcfce7;
  color: #15803d;
}

.sport-school {
  font-size: 12px;
  color: #475569;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 4px;
}

.details-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.detail-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-box--full {
  grid-column: 1 / -1;
}

.detail-label {
  font-size: 11.5px;
  font-weight: 600;
  color: #64748b;
  text-transform: uppercase;
}

.detail-value {
  font-size: 14px;
  color: #0c1e3d;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 6px;
}

/* Switch Styles */
.switch-container {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 0;
}

.switch {
  position: relative;
  display: inline-block;
  width: 48px;
  height: 24px;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  cursor: pointer;
  top: 0; left: 0; right: 0; bottom: 0;
  background-color: #cbd5e1;
  transition: .3s;
  border-radius: 24px;
}

.slider:before {
  position: absolute;
  content: "";
  height: 18px;
  width: 18px;
  left: 3px;
  bottom: 3px;
  background-color: white;
  transition: .3s;
  border-radius: 50%;
}

input:checked + .slider {
  background-color: #0284c7;
}

input:checked + .slider:before {
  transform: translateX(24px);
}

.switch-label {
  font-size: 13.5px;
  color: #0c1e3d;
  font-weight: 500;
}

/* Resto de estilos base */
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

.students-page {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding-bottom: 1rem;
}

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

.category-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 20px;
  text-transform: uppercase;
}

.badge-info { background: #e0f2fe; color: #0284c7; }

.status-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
}

.status-pill.status-draft { background-color: #fef3c7; color: #b45309; }

.field-label {
  font-size: 12px;
  font-weight: 500;
  color: #0C1E3D;
  margin-bottom: 6px;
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

.textarea-input {
  height: 75px;
  padding: 8px 12px;
  resize: vertical;
}

select.field-input {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%234A6FA5' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  padding-right: 32px;
  cursor: pointer;
}

.req { color: #C9A84C; }

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem 1.25rem;
}

.form-row-wrap {
  flex-wrap: wrap;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.field--full {
  grid-column: 1 / -1;
}

.list-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.toolbar-left-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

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
</style>