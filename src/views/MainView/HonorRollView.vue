<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { useAuthStore } from '@/stores/authStore.ts'
import { useApi } from '@/composables/useApi.ts'
import DiplomaModal from '@/components/DiplomaModal.vue'
import {
  Award, Download, User, Search, Eye, X,
  Edit3, GraduationCap, PlusCircle, Loader2
} from 'lucide-vue-next'


const authStore = useAuthStore()

const academicLevels = ref([])
const academicPeriods = ref([])
const gradingPeriods = ref([])
const groupsCatalog = ref([])

const loadingCatalogs = ref(true)
const initializing = ref(true)
const cascading = ref(false)

/* Selecciones activas */
const selectedLevelId = ref(null)
const selectedPeriodId = ref(null)
const selectedGradingPeriodId = ref(null)
const selectedGroupId = ref('')

/* Datos y estado de la tabla principal */
const studentsList = ref([])
const searchQuery = ref('')
const isLoading = ref(true)
const errorMessage = ref('')
const selectedStudent = ref(null)

/* Usuario actual y permisos */
const currentUser = ref(null)
const userRole = computed(() => authStore.session?.user?.role?.name || 'Padre de Familia')
const hasEditPermissions = computed(() => ['Administrador', 'Docente'].includes(userRole.value))
const isGlobalAdmin = computed(() => !currentUser.value?.school_id)

const schoolsList = ref([])

/* ── CATÁLOGOS FILTRADOS LOCALMENTE POR NIVEL ──────────────────────── */
const filteredAcademicPeriods = computed(() => {
  if (!selectedLevelId.value) return academicPeriods.value
  return academicPeriods.value.filter(p => {
    const periodLevelId = p.educational_level_id || p.educational_level?.id || p.level_id
    return !periodLevelId || String(periodLevelId) === String(selectedLevelId.value)
  })
})

const filteredGroupsCatalog = computed(() => {
  if (!selectedLevelId.value) return groupsCatalog.value
  return groupsCatalog.value.filter(g => {
    const groupLevelId = g.educational_level_id || g.educational_level?.id || g.level_id
    return !groupLevelId || String(groupLevelId) === String(selectedLevelId.value)
  })
})

const filteredGradingPeriods = computed(() => {
  let periods = gradingPeriods.value

  if (selectedPeriodId.value) {
    periods = periods.filter(gp => gp.academic_period?.id === selectedPeriodId.value || gp.academic_period_id === selectedPeriodId.value)
  }

  if (selectedLevelId.value) {
    periods = periods.filter(gp => {
      const gpLevelId = gp.educational_level_id || gp.educational_level?.id || gp.level_id
      return !gpLevelId || String(gpLevelId) === String(selectedLevelId.value)
    })
  }

  return periods
})

/* ── USUARIO Y CATÁLOGO DE ESCUELAS (solo para admin global) ───────── */
async function fetchCurrentUser() {
  const { data } = await useApi('me').get().json()
  if (data.value?.data) currentUser.value = data.value.data
}

async function fetchSchools() {
  const { data, error } = await useApi('schools').get().json()
  schoolsList.value = (!error.value && data.value?.data) ? data.value.data : []
}

/* ── FETCHERS DE CATÁLOGOS (todos scoped al nivel seleccionado) ────── */
async function fetchAcademicLevels() {
  const { data, error } = await useApi('educational-levels').get().json()
  academicLevels.value = (!error.value && data.value?.data) ? data.value.data : []
  if (academicLevels.value.length && !selectedLevelId.value) {
    selectedLevelId.value = academicLevels.value[0].id
  }
}

async function fetchAcademicPeriods(levelId) {
  if (!levelId) {
    academicPeriods.value = []
    selectedPeriodId.value = null
    return
  }
  const { data, error } = await useApi(`academic-periods?level_id=${levelId}`).get().json()
  academicPeriods.value = (!error.value && data.value?.data) ? data.value.data : []
  selectedPeriodId.value = academicPeriods.value.length ? academicPeriods.value[0].id : null
}

async function fetchGradingPeriods(periodId, levelId) {
  if (!periodId) {
    gradingPeriods.value = []
    selectedGradingPeriodId.value = null
    return
  }
  const params = new URLSearchParams()
  params.append('academic_period_id', periodId)
  if (levelId) params.append('level_id', levelId)

  const { data, error } = await useApi(`grading-periods?${params.toString()}`).get().json()
  gradingPeriods.value = (!error.value && data.value?.data) ? data.value.data : []
  selectedGradingPeriodId.value = null
}

async function fetchGroups(levelId) {
  if (!levelId) {
    groupsCatalog.value = []
    selectedGroupId.value = ''
    return
  }
  const { data, error } = await useApi(`groups?level_id=${levelId}`).get().json()
  groupsCatalog.value = (!error.value && data.value?.data) ? data.value.data : []
  selectedGroupId.value = ''
}

/* ── FETCH DEL CUADRO DE HONOR (filtrado en backend) ───────────────── */
async function fetchHonorRollData() {
  if (!selectedLevelId.value || !selectedPeriodId.value) {
    studentsList.value = []
    isLoading.value = false
    return
  }

  isLoading.value = true
  errorMessage.value = ''

  try {
    const params = new URLSearchParams()
    params.append('level_id', selectedLevelId.value)
    params.append('academic_period_id', selectedPeriodId.value)
    if (selectedGradingPeriodId.value) params.append('grading_period_id', selectedGradingPeriodId.value)
    if (selectedGroupId.value) params.append('group_id', selectedGroupId.value)

    const { data, error } = await useApi(`honor-roll?${params.toString()}`).get().json()
    if (error.value) throw new Error('Error al conectar con la API')

    studentsList.value = data.value?.status ? data.value.data : []
  } catch (err) {
    console.error(err)
    errorMessage.value = 'No se pudo sincronizar el Cuadro de Honor institucional.'
    studentsList.value = []
  } finally {
    isLoading.value = false
  }
}

/* ── CARGA INICIAL EN CASCADA (nivel → periodos → parciales/grupos) ── */
onMounted(async () => {
  loadingCatalogs.value = true
  await fetchCurrentUser()
  await fetchAcademicLevels()
  await fetchAcademicPeriods(selectedLevelId.value)
  await Promise.all([
    fetchGradingPeriods(selectedPeriodId.value, selectedLevelId.value),
    fetchGroups(selectedLevelId.value),
  ])
  if (isGlobalAdmin.value) await fetchSchools()
  loadingCatalogs.value = false
  initializing.value = false
  await fetchHonorRollData()
})

watch(selectedLevelId, async (newLevelId) => {
  if (initializing.value) return
  cascading.value = true
  loadingCatalogs.value = true

  studentsList.value = []
  selectedStudent.value = null
  selectedPeriodId.value = null
  selectedGradingPeriodId.value = null
  selectedGroupId.value = ''
  academicPeriods.value = []
  gradingPeriods.value = []
  groupsCatalog.value = []

  await fetchAcademicPeriods(newLevelId)

  if (selectedPeriodId.value) {
    await Promise.all([
      fetchGradingPeriods(selectedPeriodId.value, newLevelId),
      fetchGroups(newLevelId),
    ])
  } else {
    await fetchGroups(newLevelId)
  }

  loadingCatalogs.value = false
  cascading.value = false
  await fetchHonorRollData()
})

watch(selectedPeriodId, async () => {
  if (initializing.value || cascading.value) return
  await fetchGradingPeriods(selectedPeriodId.value, selectedLevelId.value)
  await fetchHonorRollData()
})

watch(selectedGradingPeriodId, () => { if (!initializing.value && !cascading.value) fetchHonorRollData() })
watch(selectedGroupId, () => { if (!initializing.value && !cascading.value) fetchHonorRollData() })

/* ── RANKING Y BÚSQUEDA (sobre los datos ya filtrados por el backend) ── */
const computedStudentsWithPositions = computed(() => {
  const filtered = studentsList.value.filter(student => {
    const fullName = `${student.name} ${student.last_name}`.toLowerCase()
    return fullName.includes(searchQuery.value.toLowerCase())
  })

  const sorted = [...filtered].sort((a, b) => (b.average || 0) - (a.average || 0))

  let currentRank = 0
  let lastAverage = null
  let skipCount = 0

  return sorted.map(student => {
    if (student.average !== lastAverage) {
      currentRank = currentRank + 1 + skipCount
      skipCount = 0
      lastAverage = student.average
    } else {
      skipCount++
    }

    let position = null
    if (currentRank <= 3 && student.average >= 9.0) {
      position = currentRank
    }

    return { ...student, rank: position }
  })
})

watch(computedStudentsWithPositions, (newList) => {
  if (newList.length > 0) {
    if (!selectedStudent.value || !newList.some(s => s.id === selectedStudent.value.id)) {
      selectedStudent.value = newList[0]
    }
  } else {
    selectedStudent.value = null
  }
}, { immediate: true })

/* ════════════════════════════════════════════════════════════════════
   AGREGAR ALUMNO AL CUADRO DE HONOR (honor-roll-overrides)
   Ahora vive en la esquina superior derecha, no dentro de cada alumno.
════════════════════════════════════════════════════════════════════ */
const showAddStudentModal = ref(false)
const savingAddStudent = ref(false)
const studentsCatalog = ref([])
const loadingStudentsCatalog = ref(false)

const addStudentForm = reactive({
  school_id: '',
  student_id: '',
  group_id: '',
  average: '',
})

async function fetchStudentsCatalog() {
  loadingStudentsCatalog.value = true
  try {
    const params = new URLSearchParams()
    if (selectedLevelId.value) params.append('level_id', selectedLevelId.value)
    if (isGlobalAdmin.value && addStudentForm.school_id) params.append('school_id', addStudentForm.school_id)

    const { data, error } = await useApi(`students?${params.toString()}`).get().json()
    studentsCatalog.value = (!error.value && data.value?.data) ? data.value.data : []
  } finally {
    loadingStudentsCatalog.value = false
  }
}

function openAddStudentModal() {
  addStudentForm.school_id = currentUser.value?.school_id || ''
  addStudentForm.student_id = ''
  addStudentForm.group_id = selectedGroupId.value || ''
  addStudentForm.average = ''
  showAddStudentModal.value = true

  if (isGlobalAdmin.value && schoolsList.value.length === 0) fetchSchools()
  fetchStudentsCatalog()
}

function closeAddStudentModal() {
  showAddStudentModal.value = false
}

// Si es admin global y cambia de plantel dentro del modal, recargar el catálogo de alumnos
watch(() => addStudentForm.school_id, () => {
  if (showAddStudentModal.value && isGlobalAdmin.value) fetchStudentsCatalog()
})

async function submitAddStudent() {
  if (!addStudentForm.student_id || addStudentForm.average === '') return
  if (isGlobalAdmin.value && !addStudentForm.school_id) return

  savingAddStudent.value = true
  try {
    const payload = {
      student_id: addStudentForm.student_id,
      level_id: selectedLevelId.value,
      academic_period_id: selectedPeriodId.value,
      grading_period_id: selectedGradingPeriodId.value,
      group_id: addStudentForm.group_id || null,
      average: Number(addStudentForm.average),
    }
    if (isGlobalAdmin.value) payload.school_id = addStudentForm.school_id

    const { error } = await useApi('honor-roll-overrides').post(payload).json()
    if (!error.value) {
      closeAddStudentModal()
      await fetchHonorRollData()
    }
  } finally {
    savingAddStudent.value = false
  }
}

/* ════════════════════════════════════════════════════════════════════
   GESTIONAR POSICIÓN — editar promedio / datos del alumno
════════════════════════════════════════════════════════════════════ */
const showEditPositionModal = ref(false)
const savingEditPosition = ref(false)
const editPositionTarget = ref(null)

const editPositionForm = reactive({ average: '', notes: '' })

function openEditPositionModal(student) {
  if (!hasEditPermissions.value || !student) return
  editPositionTarget.value = student
  editPositionForm.average = student.average ?? ''
  editPositionForm.notes = student.notes ?? ''
  showEditPositionModal.value = true
}

function closeEditPositionModal() {
  showEditPositionModal.value = false
  editPositionTarget.value = null
}

async function submitEditPosition() {
  if (!editPositionTarget.value) return
  savingEditPosition.value = true
  try {
    const payload = {
      _method: 'PUT',
      average: Number(editPositionForm.average),
      notes: editPositionForm.notes,
    }
    const { error } = await useApi(`honor-roll-overrides/${editPositionTarget.value.id}`).post(payload).json()
    if (!error.value) {
      closeEditPositionModal()
      await fetchHonorRollData()
    }
  } finally {
    savingEditPosition.value = false
  }
}

/* ════════════════════════════════════════════════════════════════════
   DESCARGAR DIPLOMA — reutiliza DiplomaPreviewModal con los datos del alumno
════════════════════════════════════════════════════════════════════ */
const schoolYears = ref([])

async function fetchSchoolYears() {
  const { data, error } = await useApi('school-years').get().json()
  schoolYears.value = (!error.value && data.value?.data) ? data.value.data : []
}

const showDiplomaModal = ref(false)
const diplomaStudentTarget = ref(null)

function downloadDiploma(student) {
  if (!student) return

  const currentAverage = computedStudentsWithPositions.value.find(s => s.id === student.id)?.average || student.average

  diplomaStudentTarget.value = {
    id: student.id,
    name: student.name,
    lastname: student.last_name,
    grade_average: currentAverage,
    level: student.level || '',
    grade: student.grade || '',
    section: student.section || '',
    school_name: student.school_name || ''
  }
  if (schoolYears.value.length === 0) fetchSchoolYears()
  showDiplomaModal.value = true
}

function closeDiplomaModal() {
  showDiplomaModal.value = false
  diplomaStudentTarget.value = null
}

// Cuando DiplomaPreviewModal guarda/emite el diploma, se dispara la descarga del PDF resultante.
// AJUSTA el nombre del campo (file_url / file / pdf_url) según lo que devuelva tu backend.
function handleDiplomaSaved(diploma) {
  const fileUrl = diploma?.file_url || diploma?.file || diploma?.pdf_url
  if (fileUrl) window.open(fileUrl, '_blank')
  closeDiplomaModal()
}

const selectedStudentComputedAverage = computed(() => {
  if (!selectedStudent.value) return 0.0

  // Buscamos al alumno dentro de la lista que ya tiene el ranking y datos procesados
  const currentStudentInList = computedStudentsWithPositions.value.find(s => s.id === selectedStudent.value.id)
  if (currentStudentInList) {
    return currentStudentInList.average
  }

  return selectedStudent.value.average || 0.0
})
</script>

<template>
  <div class="honor-roll-view">
    <!-- ENCABEZADO Y FILTROS -->
    <header class="honor-header">
      <div class="header-title-row">
        <div class="header-title">
          <Award class="main-badge-icon"/>
          <div>
            <h2>Cuadro de Honor</h2>
            <p>Alumnos con el más alto rendimiento académico basado en periodos y parciales.</p>
          </div>
        </div>

        <button v-if="hasEditPermissions" class="btn btn-primary" @click="openAddStudentModal" v-show="false">
          <PlusCircle :size="16"/> Agregar Alumno
        </button>
      </div>

      <div class="filter-bar glass-card">
        <!-- Pestañas de Nivel Académico -->
        <div class="selectors">
          <button
              v-for="level in academicLevels"
              :key="level.id"
              class="btn btn-tab"
              :class="{ active: selectedLevelId === level.id }"
              @click="selectedLevelId = level.id"
          >
            {{ level.name }}
          </button>
        </div>

        <div class="hierarchical-filters">
          <select v-model="selectedPeriodId" class="form-select" aria-label="Seleccionar periodo académico" :disabled="loadingCatalogs">
            <option :value="null" disabled>Seleccione Periodo</option>
            <option v-for="p in filteredAcademicPeriods" :key="p.id" :value="p.id">{{ p.name }}</option>
          </select>

          <select v-model="selectedGradingPeriodId" class="form-select" aria-label="Seleccionar parcial o sub-periodo" :disabled="loadingCatalogs">
            <option :value="null">Todos los Parciales</option>
            <option v-for="gp in filteredGradingPeriods" :key="gp.id" :value="gp.id">{{ gp.name }}</option>
          </select>

          <select v-model="selectedGroupId" class="form-select" aria-label="Filtrar por grupo específico" :disabled="loadingCatalogs">
            <option value="">Todos los Grupos</option>
            <option v-for="g in filteredGroupsCatalog" :key="g.id" :value="g.id">{{ g.name }}</option>
          </select>

          <Loader2 v-if="loadingCatalogs" class="catalogs-spinner spin" :size="16" />
        </div>

        <div class="search-input-wrapper">
          <Search class="search-icon"/>
          <input
              v-model="searchQuery"
              type="text"
              placeholder="Buscar alumno..."
          />
        </div>
      </div>
    </header>

    <div v-if="!isLoading" class="honor-workspace">

      <aside class="student-inspector glass-card">
        <div v-if="selectedStudent" class="inspector-content">
          <div class="avatar-frame">
            <User class="avatar-placeholder"/>
            <span v-if="selectedStudent.rank" class="rank-ribbon" :class="'rank-' + selectedStudent.rank">
              {{ selectedStudent.rank }}º Lugar
            </span>
          </div>

          <div class="inspector-info">
            <h3>{{ selectedStudent.name }} {{ selectedStudent.last_name }}</h3>
            <span class="badge badge-primary">{{ selectedStudent.level }}</span>

            <div class="details-grid">
              <div class="detail-item">
                <span class="label">Grado y Sección:</span>
                <span class="value">{{ selectedStudent.grade }} "{{ selectedStudent.section }}"</span>
              </div>
              <div class="detail-item">
                <span class="label">Promedio Calculado:</span>
                <span class="value score">{{ selectedStudentComputedAverage }}</span>
              </div>
            </div>

            <div class="inspector-actions">
              <button class="btn btn-accent w-full" @click="downloadDiploma(selectedStudent)">
                <Download :size="16"/> Descargar Diploma
              </button>

              <button
                  v-if="hasEditPermissions"
                  class="btn btn-outline w-full"
                  @click="openEditPositionModal(selectedStudent)"
                  v-show="false"
              >
                <Edit3 :size="16"/> Gestionar Posición / Editar
              </button>
            </div>
          </div>
        </div>
        <div v-else class="empty-inspector">
          <GraduationCap :size="48" class="text-muted"/>
          <p>Selecciona un alumno de la cuadrícula para ver su expediente y opciones de gestión.</p>
        </div>
      </aside>

      <main class="students-grid-container">
        <div v-if="errorMessage" class="no-results glass-card">
          <p>{{ errorMessage }}</p>
        </div>

        <div v-else class="grid-layout">
          <div
              v-for="student in computedStudentsWithPositions"
              :key="student.id"
              class="student-card glass-card"
              :class="{ 'is-selected': selectedStudent?.id === student.id }"
              @click="selectedStudent = student"
          >
            <div v-if="student.rank" class="medal-tag" :class="'rank-' + student.rank">
              {{ student.rank }}º
            </div>

            <div class="card-avatar">
              <User :size="28"/>
            </div>

            <div class="card-meta">
              <h4>{{ student.name }}</h4>
              <p>{{ student.grade }} "{{ student.section }}"</p>
              <span class="card-avg">{{ student.average }}</span>
            </div>

            <div class="card-overlay-actions">
              <span class="action-hint">
                <Eye :size="14"/> {{ hasEditPermissions ? 'Gestionar' : 'Ver' }}
              </span>
            </div>
          </div>
        </div>

        <div v-if="!errorMessage && computedStudentsWithPositions.length === 0" class="no-results glass-card">
          <p>No se encontraron registros de excelencia académica con los filtros seleccionados.</p>
        </div>
      </main>

    </div>

    <!-- PANTALLA DE CARGA -->
    <div v-else class="loader-container glass-card">
      <div class="spinner"></div>
      <p>Calculando promedios por periodo y parcial...</p>
    </div>

    <div v-if="showAddStudentModal" class="modal-overlay" @click.self="closeAddStudentModal">
      <div class="modal-card">
        <header class="modal-header">
          <div>
            <h2 class="modal-title">Agregar Alumno al Cuadro de Honor</h2>
            <p class="modal-subtitle">Selecciona al alumno y define su promedio para esta sección.</p>
          </div>
          <button class="icon-close" @click="closeAddStudentModal"><X :size="18" /></button>
        </header>

        <div class="modal-body">
          <form id="addStudentForm" class="form-grid" @submit.prevent="submitAddStudent">
            <div v-if="isGlobalAdmin" class="field field--full">
              <label class="field-label">Plantel escolar <span class="req">*</span></label>
              <select v-model="addStudentForm.school_id" class="field-input" required>
                <option value="" disabled>Selecciona un plantel...</option>
                <option v-for="sch in schoolsList" :key="sch.id" :value="sch.id">{{ sch.name }}</option>
              </select>
            </div>

            <div class="field field--full">
              <label class="field-label">Alumno <span class="req">*</span></label>
              <select v-model="addStudentForm.student_id" class="field-input" required :disabled="loadingStudentsCatalog">
                <option value="" disabled>{{ loadingStudentsCatalog ? 'Cargando alumnos...' : 'Selecciona un alumno...' }}</option>
                <option v-for="st in studentsCatalog" :key="st.id" :value="st.id">
                  {{ st.name }} {{ st.last_name || st.lastname }}
                </option>
              </select>
            </div>

            <div class="field">
              <label class="field-label">Grupo</label>
              <select v-model="addStudentForm.group_id" class="field-input">
                <option value="">Sin especificar</option>
                <option v-for="g in groupsCatalog" :key="g.id" :value="g.id">{{ g.name }}</option>
              </select>
            </div>

            <div class="field">
              <label class="field-label">Promedio <span class="req">*</span></label>
              <input v-model="addStudentForm.average" type="number" min="0" max="10" step="0.1" class="field-input" required />
            </div>
          </form>
        </div>

        <footer class="modal-footer">
          <button type="button" class="btn btn-outline" @click="closeAddStudentModal">Cancelar</button>
          <button type="submit" form="addStudentForm" class="btn btn-primary" :disabled="savingAddStudent">
            <Loader2 v-if="savingAddStudent" :size="16" class="spin" />
            <span>{{ savingAddStudent ? 'Guardando...' : 'Agregar al Cuadro de Honor' }}</span>
          </button>
        </footer>
      </div>
    </div>

    <div v-if="showEditPositionModal" class="modal-overlay" @click.self="closeEditPositionModal">
      <div class="modal-card" style="max-width: 420px;">
        <header class="modal-header">
          <div>
            <h2 class="modal-title">Gestionar Posición</h2>
            <p class="modal-subtitle">{{ editPositionTarget?.name }} {{ editPositionTarget?.last_name }}</p>
          </div>
          <button class="icon-close" @click="closeEditPositionModal"><X :size="18" /></button>
        </header>

        <div class="modal-body">
          <form id="editPositionForm" class="form-grid" @submit.prevent="submitEditPosition">
            <div class="field field--full">
              <label class="field-label">Promedio</label>
              <input v-model="editPositionForm.average" type="number" min="0" max="10" step="0.1" class="field-input" />
            </div>
            <div class="field field--full">
              <label class="field-label">Notas / Observaciones</label>
              <textarea v-model="editPositionForm.notes" class="field-input textarea-input" placeholder="Opcional..."></textarea>
            </div>
          </form>
        </div>

        <footer class="modal-footer">
          <button type="button" class="btn btn-outline" @click="closeEditPositionModal">Cancelar</button>
          <button type="submit" form="editPositionForm" class="btn btn-primary" :disabled="savingEditPosition">
            <Loader2 v-if="savingEditPosition" :size="16" class="spin" />
            <span>Guardar Cambios</span>
          </button>
        </footer>
      </div>
    </div>

    <!-- ══════════════════════════════════════════════════════════════
         DIPLOMA: reutiliza el componente existente, prefilled
    ══════════════════════════════════════════════════════════════ -->
    <DiplomaModal
        :show="showDiplomaModal"
        mode="create"
        :student="diplomaStudentTarget"
        :academic-periods="academicPeriods"
        :school-years="schoolYears"
        :grading-periods="gradingPeriods"
        @close="closeDiplomaModal"
        @saved="handleDiplomaSaved"
    />
  </div>
</template>

<style scoped>
.honor-roll-view {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  width: 100%;
}

.honor-header {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.header-title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.header-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.main-badge-icon {
  width: 36px;
  height: 36px;
  color: var(--accent);
}

.filter-bar {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1rem;
  justify-content: space-between;
  align-items: center;
}

@media (min-width: 768px) {
  .filter-bar { flex-direction: row; flex-wrap: wrap; }
}

.selectors {
  display: flex;
  gap: 0.5rem;
  width: 100%;
}

@media (min-width: 768px) {
  .selectors { width: auto; }
}

.btn-tab {
  flex: 1;
  padding: 8px 14px;
  background: transparent;
  color: var(--text-muted);
  border: 1px solid var(--border-default);
}

.btn-tab.active {
  background: var(--primary);
  color: #fff;
  border-color: var(--primary);
}

.hierarchical-filters {
  display: flex;
  gap: 0.5rem;
  width: 100%;
  align-items: center;
}

@media (min-width: 768px) {
  .hierarchical-filters { width: auto; }
}

.catalogs-spinner {
  color: var(--text-muted);
  flex-shrink: 0;
}

.form-select {
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-default);
  background: var(--surface-card, #fff);
  color: var(--text-main);
  font-size: 13px;
}

.form-select:disabled {
  opacity: .6;
  cursor: not-allowed;
}

.search-input-wrapper {
  position: relative;
  width: 100%;
}

@media (min-width: 768px) {
  .search-input-wrapper { max-width: 240px; }
}

.search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted);
  width: 16px;
}

.search-input-wrapper input {
  width: 100%;
  padding-left: 36px;
  padding-top: 8px;
  padding-bottom: 8px;
}

.honor-workspace {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.5rem;
  align-items: start;
}

@media (min-width: 1024px) {
  .honor-workspace {
    grid-template-columns: 320px 1fr;
  }
}

.student-inspector {
  padding: 1.5rem;
  position: sticky;
  top: 90px;
  text-align: center;
}

.avatar-frame {
  position: relative;
  width: 120px;
  height: 120px;
  margin: 0 auto 1.5rem;
  background: var(--primary-soft);
  border: 2px solid var(--border-strong);
  border-radius: var(--radius-lg);
  display: flex;
  align-items: center;
  justify-content: center;
}

.avatar-placeholder {
  width: 60px;
  height: 60px;
  color: var(--text-muted);
}

.rank-ribbon {
  position: absolute;
  bottom: -10px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 11px;
  font-weight: 700;
  padding: 3px 12px;
  border-radius: var(--radius-full);
  color: #fff;
  box-shadow: var(--shadow-sm);
}

.rank-1 { background-color: #d97706; }
.rank-2 { background-color: #64748b; }
.rank-3 { background-color: #b45309; }

.inspector-info h3 {
  font-size: 1.2rem;
  margin-bottom: 0.5rem;
}

.details-grid {
  margin: 1.5rem 0;
  border-top: 1px solid var(--border-default);
  padding-top: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  text-align: left;
}

.detail-item {
  display: flex;
  justify-content: space-between;
  font-size: 14px;
}

.detail-item .label { color: var(--text-muted); }
.detail-item .value { font-weight: 600; }
.detail-item .value.score {
  color: #16a34a;
  font-size: 16px;
}

.inspector-actions {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.w-full { width: 100%; }

.students-grid-container {
  width: 100%;
}

.grid-layout {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(135px, 1fr));
  gap: 1rem;
}

.student-card {
  position: relative;
  padding: 1.25rem 1rem;
  text-align: center;
  cursor: pointer;
  border: 1px solid transparent;
  transition: transform 0.2s ease, border-color 0.2s ease;
}

.student-card:hover {
  transform: translateY(-2px);
  border-color: var(--border-strong);
}

.student-card.is-selected {
  border-color: var(--primary);
  background: var(--primary-soft);
}

.medal-tag {
  position: absolute;
  top: 8px;
  right: 8px;
  font-size: 10px;
  font-weight: 700;
  width: 22px;
  height: 22px;
  border-radius: var(--radius-full);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.card-avatar {
  width: 50px;
  height: 50px;
  border-radius: var(--radius-full);
  background: var(--neutral-100, #f1f5f9);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 0.75rem;
  color: var(--text-muted);
}

.card-meta h4 {
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-meta p { font-size: 12px; color: var(--text-muted); }

.card-avg {
  display: inline-block;
  margin-top: 0.5rem;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-main);
  background: var(--border-default);
  padding: 2px 8px;
  border-radius: var(--radius-sm);
}

.action-hint {
  font-size: 11px;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin-top: 0.5rem;
}

.no-results, .loader-container {
  padding: 3rem;
  text-align: center;
  color: var(--text-muted);
}

.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid var(--border-default);
  border-top-color: var(--primary);
  border-radius: var(--radius-full);
  margin: 0 auto 1rem;
  animation: spin 0.8s linear infinite;
}

.spin {
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* ── Modales (Agregar Alumno / Gestionar Posición) ─────────────────── */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(8px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.modal-card {
  width: 100%;
  max-width: 520px;
  background: var(--surface-card, #fff);
  border-radius: 12px;
  border: 1px solid var(--border-default);
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.15);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-header {
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid var(--border-default);
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.modal-title {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
  color: var(--text-main);
}

.modal-subtitle {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--text-muted);
}

.modal-body {
  padding: 1.5rem;
  max-height: 60vh;
  overflow-y: auto;
}

.modal-footer {
  padding: 1rem 1.5rem;
  border-top: 1px solid var(--border-default);
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  background: var(--neutral-50, #f8fafc);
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
  color: var(--text-muted);
  background: transparent;
}

.icon-close:hover {
  background: #fef2f2;
  color: #ef4444;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem 1.25rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.field--full {
  grid-column: 1 / -1;
}

.field-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-main);
}

.field-input {
  height: 42px;
  border-radius: 8px;
  border: 1.5px solid var(--border-default);
  background-color: var(--neutral-50, #f4f7fa);
  font-size: 13.5px;
  color: var(--text-main);
  padding: 0 14px;
  width: 100%;
  box-sizing: border-box;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.field-input:focus {
  border-color: var(--primary);
  background-color: #fff;
  outline: none;
}

.textarea-input {
  height: 75px;
  padding: 8px 12px;
  resize: vertical;
}

.req { color: #C9A84C; }

@media (max-width: 640px) {
  .form-grid { grid-template-columns: 1fr; }
}
</style>