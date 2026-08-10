<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { useApi } from '@/composables/useApi'
import {
  Users, User, Loader, BookOpen, RefreshCw, Save, Check,
  AlertCircle, ClipboardEdit, Search, SlidersHorizontal, X, ArrowLeft
} from 'lucide-vue-next'
import {AcademicPeriod, EducationalLevel, GradingPeriod, Group, SchoolYear, Student, Subject} from "@/types/types";

interface GradeMatrixRecord {
  student_id: number;
  student_name: string;
  student_lastname: string;
  photo_url: string | null;
  grade_average: number;
  periods: {
    [periodId: number]: {
      id: number | null;
      score: number | string;
      is_open: boolean;
    }
  };
}

const loadingCatalogs = ref<boolean>(false)
const loadingStudents = ref<boolean>(false)
const submitting = ref<boolean>(false)

const currentMode = ref<'view' | 'capture'>('view')

const submitState = ref<'success' | 'error' | null>(null)
const submitMsg = ref<string>('')

const searchQuery = ref<string>('')
const selectedLevel = ref<number | ''>('')
const captureLevel = ref<number | ''>('')

// ─── USUARIO Y PLANTELES ─────────────────────────────────────────────────
const authUser = ref<any>(null)
const schools = ref<any[]>([])
const selectedSchoolId = ref<number | ''>('')

const hasNoSchool = computed(() => {
  // Ajusta esta condición según cómo devuelva tu API al usuario autenticado (ej: authUser.value?.school_id)
  return !authUser.value?.school_id
})

// ─── CATÁLOGOS LOCALES ───────────────────────────────────────────────────
const educationalLevels = ref<EducationalLevel[]>([])
const myGroups = ref<Group[]>([])
const subjects = ref<Subject[]>([])
const schoolYears = ref<SchoolYear[]>([])
const academicPeriods = ref<AcademicPeriod[]>([])
const gradingPeriods = ref<GradingPeriod[]>([])
const groupStudents = ref<Student[]>([])

const gradesMatrix = ref<GradeMatrixRecord[]>([])
const captureScores = reactive<Record<number, string | number>>({})
const editingCaptureScores = reactive<Record<number, boolean>>({})

const filters = reactive({
  group_id: '',
  subject_id: '',
  school_year_id: '',
  academic_period_id: '',
  grading_period_id: '',
})

// ─── COMPUTED PROPERTIES ─────────────────────────────────────────────────
const filteredGroups = computed(() => {
  if (selectedLevel.value === '') return myGroups.value
  return myGroups.value.filter(g => {
    const levelId = typeof g.educational_level === 'object' && g.educational_level !== null
        ? (g.educational_level as any).id
        : g.educational_level;
    return String(levelId) === String(selectedLevel.value)
  })
})

const captureFilteredGroups = computed(() => {
  if (captureLevel.value === '') return myGroups.value
  return myGroups.value.filter(g => {
    const levelId = typeof g.educational_level === 'object' && g.educational_level !== null
        ? (g.educational_level as any).id
        : g.educational_level;
    return String(levelId) === String(captureLevel.value)
  })
})

const filteredSubjects = computed(() => {
  const currentLevel = currentMode.value === 'view' ? selectedLevel.value : captureLevel.value;
  if (!currentLevel) return subjects.value;

  return subjects.value.filter(s => {
    const subLevelId = typeof s.educational_level === 'object' && s.educational_level !== null
        ? (s.educational_level as any).id
        : (s as any).educational_level_id || s.educational_level;

    return !subLevelId || String(subLevelId) === String(currentLevel);
  });
})

const filteredAcademicPeriods = computed(() => {
  const currentLevel = currentMode.value === 'view' ? selectedLevel.value : captureLevel.value;
  if (!currentLevel) return academicPeriods.value;

  return academicPeriods.value.filter(p => {
    const periodLevelId = p.educational_level_id || (p as any).educational_level?.id;
    return !periodLevelId || String(periodLevelId) === String(currentLevel);
  });
})

const filtersComplete = computed<boolean>(()=>{
    const baseComplete = !!(filters.group_id && filters.subject_id && filters.school_year_id &&
        filters.academic_period_id && filters.grading_period_id);
    if (hasNoSchool.value) {
      return baseComplete && !!selectedSchoolId.value;
    }
    return baseComplete
})

const filteredMatrix = computed(() => {
  if (!searchQuery.value.trim()) return gradesMatrix.value
  const query = searchQuery.value.toLowerCase()
  return gradesMatrix.value.filter(row =>
      row.student_name.toLowerCase().includes(query) ||
      row.student_lastname.toLowerCase().includes(query)
  )
})

const visibleGradingPeriods = computed(() => {
  if (!filters.academic_period_id) {
    let periods = gradingPeriods.value;
    if (selectedLevel.value !== '') {
      const validPeriodIds = filteredAcademicPeriods.value.map(ap => ap.id);
      periods = periods.filter(gp => gp.academic_period && validPeriodIds.includes(gp.academic_period.id));
    }
    return [...periods].sort((a, b) => {
      const pA = a.academic_period?.id || 0;
      const pB = b.academic_period?.id || 0;
      return pA - pB;
    });
  }
  return gradingPeriods.value.filter(gp => gp.academic_period?.id === parseInt(filters.academic_period_id))
})

function getParentPeriodName(academicPeriodId: number): string {
  const period = academicPeriods.value.find(p => p.id === academicPeriodId)
  return period ? period.name : 'General'
}

// ─── CARGA DE CATÁLOGOS DESDE LA API ──────────────────────────────────────
async function fetchInitialCatalogs() {
  loadingCatalogs.value = true
  try {
    // Obtenemos primero el usuario para evaluar si requiere el select de escuelas
    const resUser = await useApi('user').get().json()
    if (resUser.data.value) {
      authUser.value = resUser.data.value.data || resUser.data.value
    }

    const requests: any = [
      useApi('educational-levels').get().json(),
      useApi('groups').get().json(),
      useApi('school-years').get().json(),
      useApi('academic-periods').get().json(),
      useApi('grading-periods').get().json()
    ]

    // Si no tiene school_id, cargamos también el catálogo de escuelas
    if (hasNoSchool.value) {
      requests.push(useApi('schools').get().json())
    }

    const responses = await Promise.all(requests)

    const [resLevels, resGroups, resYears, resPeriods, resGrading, resSchools] = responses

    if (resLevels.data.value?.status) educationalLevels.value = resLevels.data.value.data
    if (resGroups.data.value?.status) myGroups.value = resGroups.data.value.data
    if (resYears.data.value?.status) schoolYears.value = resYears.data.value.data
    if (resPeriods.data.value?.status) academicPeriods.value = resPeriods.data.value.data
    if (resGrading.data.value?.status) gradingPeriods.value = resGrading.data.value.data
    if (resSchools && resSchools.data.value?.status) schools.value = resSchools.data.value.data

    if (schoolYears.value.length > 0) {
      filters.school_year_id = schoolYears.value[0].id.toString()
    }
  } catch (e) {
    showFeedback('error', 'Error al cargar los catálogos estructurales.')
  } finally {
    loadingCatalogs.value = false
  }
}

// Watchers de limpieza y sincronización
watch(selectedLevel, () => {
  filters.group_id = ''
  filters.subject_id = ''
  filters.academic_period_id = ''
  subjects.value = []
  gradesMatrix.value = []
})

watch(captureLevel, () => {
  filters.group_id = ''
  filters.subject_id = ''
  filters.academic_period_id = ''
  filters.grading_period_id = ''
  subjects.value = []
  groupStudents.value = []
})

watch(() => filters.group_id, async (newGroup) => {
  filters.subject_id = ''
  subjects.value = []
  groupStudents.value = []
  gradesMatrix.value = []
  clearCaptureScores()

  if (!newGroup) return
  loadingStudents.value = true

  try {
    const [resSubjects, resStudents] = await Promise.all([
      useApi(`subjects?group_id=${newGroup}`).get().json(),
      useApi(`students?group_id=${newGroup}`).get().json()
    ])

    if (resSubjects.data.value?.status) subjects.value = resSubjects.data.value.data
    if (resStudents.data.value?.status) groupStudents.value = resStudents.data.value.data

    if (subjects.value.length > 0) {
      filters.subject_id = subjects.value[0].id.toString()
      if (currentMode.value === 'view') {
        await syncFullCycleGrades()
      }
    }
  } catch (e) {
    showFeedback('error', 'Error al sincronizar los componentes del grupo.')
  } finally {
    loadingStudents.value = false
  }
})

watch([() => filters.subject_id, () => filters.academic_period_id], async () => {
  if (currentMode.value === 'view' && filters.group_id && filters.subject_id) {
    await syncFullCycleGrades()
  }
})

watch(() => filters.grading_period_id, async () => {
  if (filters.group_id && filters.subject_id) {
    await syncFullCycleGrades()
  }
  prepareCaptureScores()
})

async function syncFullCycleGrades() {
  if (!filters.group_id || !filters.subject_id) return
  loadingStudents.value = true
  try {
    const url = `grades?group_id=${filters.group_id}&subject_id=${filters.subject_id}`
    const { data } = await useApi(url).get().json()

    const rawGrades = data.value?.status && data.value.data ? data.value.data : []

    gradesMatrix.value = groupStudents.value.map(student => {
      const periodsMap: Record<number, { id: number, score: number | string; is_open: boolean }> = {}

      visibleGradingPeriods.value.forEach(gp => {
        const match = rawGrades.find((g: any) =>
            Number(g.student_id) === Number(student.id) &&
            Number(g.grading_period_id) === Number(gp.id)
        )

        const now = new Date()
        const start = gp.start_date ? new Date(gp.start_date) : null
        const end = gp.end_date ? new Date(gp.end_date) : null
        const isOpen = start && end ? (now >= start && now <= end) : false

        periodsMap[gp.id] = {
          id: match ? match.id : null,
          score: match && match.score !== null ? match.score : '',
          is_open: isOpen
        }
      })

      return {
        student_id: student.id,
        student_name: student.name,
        student_lastname: student.lastname,
        photo_url: student.photo_url || null,
        grade_average: computed(() => {
          const scores = Object.values(periodsMap)
              .map(p => p.score)
              .filter(score => score !== '' && score !== null && score !== undefined)
              .map(score => parseFloat(score as string));

          if (scores.length === 0) return 0;

          const sum = scores.reduce((acc, curr) => acc + curr, 0);
          return sum / scores.length;
        }).value,
        periods: periodsMap
      }
    })
  } catch (e) {
    console.error('Error cargando histórico de ciclo.', e)
  } finally {
    loadingStudents.value = false
  }
}

function prepareCaptureScores() {
  clearCaptureScores()
  if (!filters.grading_period_id) return

  gradesMatrix.value.forEach(row => {
    const gpId = parseInt(filters.grading_period_id)
    if (row.periods[gpId]) {
      captureScores[row.student_id] = row.periods[gpId].score
    }
  })
}

function clearCaptureScores() {
  groupStudents.value.forEach(s => {
    captureScores[s.id] = ''
  })
}

function scoreClass(score: string | number | null): string {
  if (score === '' || score === null || score === undefined) return 'score--neutral'
  const val = parseFloat(score as string)
  if (val >= 9.0) return 'score--excellent'
  if (val >= 7.0) return 'score--good'
  if (val >= 6.0) return 'score--regular'
  return 'score--low'
}

async function updateSingleGradeInline(studentId: number, gpId: number, newScore: string | number, gradeId: number | null) {
  if (newScore === '') return

  const val = parseFloat(newScore as string)
  if (isNaN(val) || val < 0 || val > 10) {
    showFeedback('error', 'La calificación debe estar entre 0.0 y 10.0')
    await syncFullCycleGrades()
    return
  }

  const activeSchoolId = hasNoSchool.value ? selectedSchoolId.value : (authUser.value?.school_id || 1)

  try {
    const gradingPeriodObj = gradingPeriods.value.find(gp => gp.id === gpId)
    const academicPeriodId = gradingPeriodObj?.academic_period?.id || filters.academic_period_id || 1

    if (gradeId) {
      const { data } = await useApi(`grades/${gradeId}`).put({ score: val }).json()
      if (data.value?.status) {
        showFeedback('success', 'Calificación actualizada con éxito.')
        await syncFullCycleGrades()
      }
    } else {
      const payload = {
        school_id: activeSchoolId,
        student_id: studentId,
        subject_id: parseInt(filters.subject_id),
        school_year_id: parseInt(filters.school_year_id),
        academic_period_id: parseInt(String(academicPeriodId)),
        grading_period_id: gpId,
        score: val
      }
      const { data } = await useApi('grades').post(payload).json()
      if (data.value?.status) {
        showFeedback('success', 'Calificación asentada con éxito.')
        await syncFullCycleGrades()
      }
    }
  } catch (e) {
    showFeedback('error', 'No se pudo procesar la calificación.')
    await syncFullCycleGrades()
  }
}

async function saveBulkGrades() {
  if (!filtersComplete.value) return
  submitting.value = true
  submitState.value = null

  const gradesToCreate: any = []
  const gradesToUpdate: any = []
  const gpId = parseInt(filters.grading_period_id)
  const activeSchoolId = hasNoSchool.value ? selectedSchoolId.value : (authUser.value?.school_id || 1)

  gradesMatrix.value.forEach(row => {
    const currentScore = captureScores[row.student_id]

    if (currentScore !== '' && currentScore !== null && currentScore !== undefined) {
      const numericScore = Number(currentScore)
      const existingPeriodData = row.periods[gpId]

      if (existingPeriodData && existingPeriodData.id) {
        if (Number(existingPeriodData.score) !== numericScore) {
          gradesToUpdate.push({
            id: existingPeriodData.id,
            student_id: row.student_id,
            score: numericScore
          })
        }
      } else {
        gradesToCreate.push({
          student_id: row.student_id,
          score: numericScore
        })
      }
    }
  })

  try {
    let successOperation = false

    if (gradesToCreate.length > 0) {
      const storePayload = {
        school_id: activeSchoolId,
        subject_id: parseInt(filters.subject_id),
        school_year_id: parseInt(filters.school_year_id),
        academic_period_id: parseInt(filters.academic_period_id),
        grading_period_id: gpId,
        grades: gradesToCreate
      }
      const { data } = await useApi('grades/bulk-store').post(storePayload).json()
      if (data.value?.status) successOperation = true
    }

    if (gradesToUpdate.length > 0) {
      const updatePayload = {
        grades: gradesToUpdate.map(g => ({
          id: g.id,
          student_id: g.student_id,
          score: g.score
        }))
      }

      const { data } = await useApi('grades/bulk-update').put(updatePayload).json()
      if (data.value?.status) successOperation = true
    }

    if (successOperation || (gradesToCreate.length === 0 && gradesToUpdate.length === 0)) {
      showFeedback('success', 'Bloque de calificaciones procesado exitosamente.')
      await syncFullCycleGrades()
      currentMode.value = 'view'
    } else {
      showFeedback('error', 'No se pudieron guardar los cambios.')
    }
  } catch (e) {
    showFeedback('error', 'Fallo de conexión con el servidor académico.')
  } finally {
    submitting.value = false
  }
}

function showFeedback(state: 'success' | 'error', message: string) {
  submitState.value = state
  submitMsg.value = message
  setTimeout(() => { submitState.value = null }, 4000)
}

onMounted(() => {
  fetchInitialCatalogs()
})
</script>

<template>
  <div class="students-page">
    <div class="page-header">
      <div>
        <p class="page-eyebrow">Académico</p>
        <h1 class="page-title">Historial & Calificaciones</h1>
      </div>

      <div class="header-actions">
        <button
            v-if="currentMode === 'view'"
            class="btn btn-primary"
            @click="currentMode = 'capture'"
        >
          <ClipboardEdit :size="16" />
          Gestionar Calificaciones
        </button>
        <button
            v-else
            class="btn btn-outline"
            @click="currentMode = 'view'"
        >
          <ArrowLeft :size="16" />
          Volver al Historial
        </button>
      </div>
    </div>

    <Transition name="fade">
      <div v-if="submitState" class="form-alert" :class="submitState === 'success' ? 'form-alert--success' : 'form-alert--error'" role="alert">
        <component :is="submitState === 'success' ? Check : AlertCircle" :size="15" />
        {{ submitMsg }}
      </div>
    </Transition>

    <div v-if="loadingCatalogs" class="list-state">
      <Loader :size="20" class="spin" />
      <span>Cargando estructuras escolares…</span>
    </div>

    <template v-else>

      <template v-if="currentMode === 'view'">
        <!-- Filtros integrados sin marco blanco -->
        <section class="filters-inline-container">
          <div class="filters-top-bar">
            <div class="search-box">
              <Search :size="18" class="search-icon" />
              <input
                  v-model="searchQuery"
                  type="text"
                  placeholder="Buscar alumno por nombre o apellido..."
                  class="field-input search-input"
              />
              <button v-if="searchQuery" @click="searchQuery = ''" class="clear-search">
                <X :size="14" />
              </button>
            </div>
          </div>

          <!-- Pestañas de Niveles Educativos (Desde el catálogo) -->
          <div class="academic-tabs-row">
            <span class="tabs-label">Nivel:</span>
            <div class="mode-tabs">
              <button
                  type="button"
                  class="mode-tab"
                  :class="{ 'mode-tab--active': selectedLevel === '' }"
                  @click="selectedLevel = ''"
              >
                Todos
              </button>
              <button
                  type="button"
                  v-for="lvl in educationalLevels"
                  :key="lvl.id"
                  class="mode-tab"
                  :class="{ 'mode-tab--active': selectedLevel === lvl.id }"
                  @click="selectedLevel = lvl.id"
              >
                {{ lvl.name }}
              </button>
            </div>
          </div>

          <!-- Selects de Grupo y Materia en una sola fila -->
          <div class="group-subject-row">
            <div class="field half-width">
              <div class="field half-width">
                <label class="field-label">Grupo</label>
                <select v-model="filters.group_id" class="field-input">
                  <option value="">Seleccionar Grupo...</option>
                  <option v-for="g in filteredGroups" :key="g.id" :value="g.id">
                    {{ `${g.grade?.name ?? ''} '${g.section}'` }}
                  </option>
                </select>
              </div>
            </div>

            <div class="field half-width">
              <label class="field-label">Materia</label>
              <select v-model="filters.subject_id" :disabled="!filters.group_id" class="field-input">
                <option value="">{{ filters.group_id ? 'Todas las Materias...' : 'Elige grupo primero' }}</option>
                <option v-for="s in filteredSubjects" :key="s.id" :value="s.id">{{ s.name }}</option>
              </select>
            </div>
          </div>

          <!-- Sub-barra de Periodos Académicos -->
          <div class="academic-tabs-row" v-if="filters.group_id">
            <span class="tabs-label">Periodo Académico:</span>
            <div class="mode-tabs">
              <button
                  type="button"
                  class="mode-tab"
                  :class="{ 'mode-tab--active': filters.academic_period_id === '' }"
                  @click="filters.academic_period_id = ''"
              >
                Todo el Ciclo
              </button>
              <button
                  type="button"
                  v-for="ap in filteredAcademicPeriods"
                  :key="ap.id"
                  class="mode-tab"
                  :class="{ 'mode-tab--active': filters.academic_period_id === ap.id.toString() }"
                  @click="filters.academic_period_id = ap.id.toString()"
              >
                {{ ap.name }}
              </button>
            </div>
          </div>
        </section>

        <section class="form-panel glass-card">
          <div v-if="!filters.group_id || !filters.subject_id" class="list-state">
            <BookOpen :size="22" style="opacity:.5" />
            <span>Selecciona un grupo y materia en los filtros superiores para desplegar el historial de calificaciones.</span>
          </div>

          <div v-else-if="loadingStudents" class="list-state">
            <Loader :size="20" class="spin" />
            <span>Consolidando tabla de calificaciones actuales…</span>
          </div>

          <div v-else-if="!filteredMatrix.length" class="list-state">
            <span>No se encontraron alumnos que coincidan con los criterios.</span>
          </div>

          <template v-else>
            <div class="table-wrap">
              <table class="students-table">
                <thead>
                <tr v-if="!filters.academic_period_id" class="header-super-row">
                  <th></th>
                  <th
                      v-for="gp in visibleGradingPeriods"
                      :key="'sub-'+gp.id"
                      class="text-center super-th"
                  >
                    <small class="meta-period-tag">{{ getParentPeriodName(gp.academic_period?.id) }}</small>
                  </th>
                  <th></th>
                </tr>
                <tr>
                  <th>Alumno</th>
                  <th v-for="gp in visibleGradingPeriods" :key="gp.id" class="text-center th-grading-name">
                    {{ gp.name }}
                  </th>
                  <th class="text-center" style="width: 110px;">Promedio</th>
                </tr>
                </thead>
                <tbody>
                <tr v-for="row in filteredMatrix" :key="row.student_id" class="table-row">
                  <td>
                    <div class="td-name">
                      <div class="student-avatar">
                        <img v-if="row.photo_url" :src="row.photo_url" :alt="row.student_name" class="student-table-avatar" />
                        <span v-else>{{ row.student_name.charAt(0) }}{{ row.student_lastname.charAt(0) }}</span>
                      </div>
                      {{ row.student_name }} {{ row.student_lastname }}
                    </div>
                  </td>

                  <td v-for="gp in visibleGradingPeriods" :key="gp.id" class="text-center">
                    <template v-if="row.periods && row.periods[gp.id]">
                      <input
                          v-if="row.periods[gp.id].is_open"
                          v-model="row.periods[gp.id].score"
                          type="number" step="0.1" min="0" max="10"
                          class="field-input matrix-inline-input"
                          :class="scoreClass(row.periods[gp.id].score)"
                          @change="updateSingleGradeInline(row.student_id, gp.id, row.periods[gp.id].score, row.periods[gp.id].id)"
                      />
                      <span v-else class="avg-chip" :class="scoreClass(row.periods[gp.id].score)">
                        {{ row.periods[gp.id].score !== '' ? Number(row.periods[gp.id].score).toFixed(1) : '-' }}
                      </span>
                    </template>
                    <span v-else class="avg-chip score--neutral">-</span>
                  </td>

                  <td class="text-center">
                    <span class="avg-chip" :class="{
                      'score--excellent': row.grade_average >= 9,
                      'score--good':      row.grade_average >= 7,
                      'score--regular':   row.grade_average >= 6,
                      'score--low':       row.grade_average > 0 && row.grade_average < 6,
                      'score--neutral':   row.grade_average === 0,
                    }">
                      {{ Number(row.grade_average).toFixed(1) }}
                    </span>
                  </td>
                </tr>
                </tbody>
              </table>
            </div>
          </template>
        </section>
      </template>

      <template v-else>
        <section class="form-panel glass-card">
          <div class="form-panel__header">
            <div>
              <h2 class="form-panel__title">Contexto de Entrada de Calificaciones</h2>
              <p class="form-panel__sub">Define los parámetros específicos y la evaluación (parcial) correspondiente.</p>
            </div>
          </div>

          <div class="form-grid">
            <!-- SELECT DE PLANTEL CONDICIONAL (Solo visible si el usuario no tiene school_id) -->
            <div v-if="hasNoSchool" class="field">
              <label class="field-label">Plantel / Escuela</label>
              <select v-model="selectedSchoolId" class="field-input">
                <option value="" disabled>Seleccionar plantel...</option>
                <option v-for="sch in schools" :key="sch.id" :value="sch.id">{{ sch.name }}</option>
              </select>
            </div>

            <div class="field">
              <label class="field-label">Ciclo Escolar</label>
              <select v-model="filters.school_year_id" class="field-input">
                <option value="" disabled>Seleccionar ciclo...</option>
                <option v-for="y in schoolYears" :key="y.id" :value="y.id.toString()">{{ y.name }}</option>
              </select>
            </div>

            <div class="field">
              <label class="field-label">Nivel Educativo</label>
              <select v-model="captureLevel" class="field-input">
                <option value="">Todos los niveles</option>
                <option v-for="lvl in educationalLevels" :key="lvl.id" :value="lvl.id">{{ lvl.name }}</option>
              </select>
            </div>

            <div class="field">
              <label class="field-label">Grupo</label>
              <select v-model="filters.group_id" class="field-input">
                <option value="" disabled>Seleccionar grupo...</option>
                <option v-for="g in captureFilteredGroups" :key="g.id" :value="g.id.toString()">
                  {{ `${g.grade?.name ?? ''} '${g.section}'` }} - {{ typeof g.educational_level === 'object' ? g.educational_level?.name : '' }}
                </option>
              </select>
            </div>

            <div class="field">
              <label class="field-label">Materia</label>
              <select v-model="filters.subject_id" :disabled="!filters.group_id" class="field-input">
                <option value="" disabled>Elegir materia...</option>
                <option v-for="s in filteredSubjects" :key="s.id" :value="s.id.toString()">{{ s.name }}</option>
              </select>
            </div>

            <div class="field">
              <label class="field-label">Periodo Académico</label>
              <select v-model="filters.academic_period_id" class="field-input">
                <option value="" disabled>Seleccionar periodo...</option>
                <option v-for="p in filteredAcademicPeriods" :key="p.id" :value="p.id.toString()">{{ p.name }}</option>
              </select>
            </div>

            <div class="field">
              <label class="field-label">Evaluación / Parcial</label>
              <select v-model="filters.grading_period_id" :disabled="!filters.academic_period_id" class="field-input">
                <option value="" disabled>Seleccionar parcial...</option>
                <option
                    v-for="gp in gradingPeriods.filter(g => g.academic_period?.id === parseInt(filters.academic_period_id))"
                    :key="gp.id"
                    :value="gp.id.toString()"
                >
                  {{ gp.name }}
                </option>
              </select>
            </div>
          </div>
        </section>

        <section class="form-panel glass-card">
          <div v-if="!filtersComplete" class="list-state">
            <SlidersHorizontal :size="20" style="opacity:.4" />
            <span>Asigna todos los campos obligatorios del contexto superior para abrir el formulario de captura masiva.</span>
          </div>

          <template v-else>
            <div class="table-wrap">
              <table class="students-table">
                <thead>
                <tr>
                  <th>Alumno</th>
                  <th style="width: 240px;" class="text-center">Calificación en este bloque</th>
                  <th>Estado de Registro</th>
                </tr>
                </thead>
                <tbody>
                <tr v-for="student in groupStudents" :key="student.id" class="table-row">
                  <td>
                    <div class="td-name">
                      <div class="student-avatar">
                        <span>{{ student.name.charAt(0) }}{{ student.lastname.charAt(0) }}</span>
                      </div>
                      {{ student.name }} {{ student.lastname }}
                    </div>
                  </td>
                  <td class="text-center">
                    <input
                        v-model="captureScores[student.id]"
                        type="number" min="0" max="10" step="0.1"
                        class="field-input score-input"
                        :class="scoreClass(captureScores[student.id])"
                        placeholder="0.0 - 10.0"
                    />
                  </td>
                  <td>
                    <span v-if="captureScores[student.id] !== '' && captureScores[student.id] !== null" class="score-indicator">
                      <span class="score-dot" :class="scoreClass(captureScores[student.id])"></span>
                      Listo para sincronizar
                    </span>
                    <span v-else class="badge-null">Vacío / Sin calificar</span>
                  </td>
                </tr>
                </tbody>
              </table>
            </div>

            <div class="capture-footer" style="margin-top: 1.5rem; display: flex; justify-content: space-between; align-items: center;">
              <span class="summary-count">
                Formulario listo para guardar ({{ groupStudents.length }} registros cargados).
              </span>
              <div class="form-actions" style="display: flex; gap: 0.5rem;">
                <button type="button" class="btn btn-outline" @click="currentMode = 'view'">Cancelar</button>
                <button type="button" class="btn btn-primary" :disabled="submitting" @click="saveBulkGrades">
                  <Loader v-if="submitting" :size="15" class="spin" />
                  <span v-else><Save :size="15"/> Confirmar Cambios</span>
                </button>
              </div>
            </div>
          </template>
        </section>
      </template>

    </template>
  </div>
</template>

<style scoped>
.students-page { display:flex; flex-direction:column; gap:1.5rem; padding-bottom:2rem; }

/* Elementos Cabecera */
.page-header { display:flex; align-items:center; justify-content:space-between; gap:1rem; flex-wrap:wrap; }
.page-eyebrow { font-size:11px; font-weight:600; letter-spacing:1.5px; text-transform:uppercase; color:var(--text-muted); margin:0 0 4px; }
.page-title { font-size:1.6rem; font-weight:700; color:var(--text-main); margin:0; letter-spacing:-0.4px; }
.header-actions { display:flex; gap:0.5rem; }

/* Filtros integrados sin recuadro blanco principal */
.filters-inline-container { display:flex; flex-direction:column; gap:1rem; padding:0.5rem 0; }
.filters-top-bar { display:flex; align-items:center; justify-content:space-between; gap:1rem; flex-wrap:wrap; }
.search-box { position:relative; flex:1; min-width:280px; max-width:460px; }
.search-icon { position:absolute; left:12px; top:50%; transform:translateY(-50%); color:var(--text-muted); pointer-events:none; }
.search-input { padding-left:36px !important; padding-right:32px !important; border-radius:var(--radius-md) !important; }
.clear-search { position:absolute; right:10px; top:50%; transform:translateY(-50%); border:none; background:none; color:var(--text-muted); cursor:pointer; display:flex; align-items:center; }

/* Grupo y Materia en una sola fila, mitad de ancho cada uno */
.group-subject-row { display:flex; gap:1rem; width:100%; }
.half-width { flex: 1 1 50%; }

/* Sub-barra de Periodos Integrada */
.academic-tabs-row { display:flex; align-items:center; gap:12px; padding-top:0.25rem; flex-wrap:wrap; }
.tabs-label { font-size:12px; font-weight:600; color:var(--text-muted); text-transform:uppercase; letter-spacing: 0.3px; }

/* Estilos de las pestañas en cascada */
.mode-tabs { display:flex; background:var(--primary-soft); border-radius:var(--radius-md); padding:3px; gap:2px; flex-wrap:wrap; }
.mode-tab {
  display:inline-flex; align-items:center; gap:6px; padding:6px 14px; border:none; border-radius:var(--radius-sm);
  font-size:12.5px; font-weight:500; cursor:pointer; font-family:inherit; background:transparent; color:var(--text-muted);
  transition:background .18s, color .18s;
}
.mode-tab--active { background:#fff; color:var(--primary); font-weight:600; box-shadow:var(--shadow-sm); }

/* Form panels e inputs embebidos en celdas de matriz general */
.form-panel { padding:1.75rem; }
.form-panel__header { display:flex; align-items:flex-start; justify-content:space-between; gap:1rem; margin-bottom:1.25rem; }
.form-panel__title { font-size:1.1rem; font-weight:700; color:var(--text-main); margin:0 0 4px; }
.form-panel__sub { font-size:12.5px; color:var(--text-muted); margin:0; line-height:1.5; max-width:520px; }

.form-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:1rem 1.25rem; }
@media(min-width:768px){ .form-grid{ grid-template-columns:repeat(3,minmax(0,1fr)); } }
@media(min-width:1100px){ .form-grid{ grid-template-columns:repeat(6,minmax(0,1fr)); } }

.field { display:flex; flex-direction:column; gap:5px; }
.field-label { font-size:12px; font-weight:500; color:var(--text-main); }
.req { color:var(--error); margin-left:2px; }
.field-input {
  height:40px; padding:0 12px; border:1.5px solid var(--border-default); border-radius:var(--radius-md);
  font-size:13.5px; color:var(--text-main); background:#fff; outline:none; width:100%; font-family:inherit;
  transition:border-color .18s, box-shadow .18s;
}
.field-input:focus { border-color:var(--navy-300); box-shadow:0 0 0 3px rgba(36,77,138,.1); }
.field-input:disabled { background:var(--primary-soft); color:var(--text-muted); cursor:not-allowed; }
select.field-input { appearance:none; background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%234A6FA5' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E"); background-repeat:no-repeat; background-position:right 10px center; padding-right:32px; cursor:pointer; }

.matrix-inline-input { width:65px !important; height:30px !important; padding:0 4px !important; text-align:center; font-size:13px !important; font-weight:600; font-family:monospace; margin:0 auto; }

/* Estructura de cabeceras cruzadas */
.header-super-row { background: rgba(0, 0, 0, 0.02); border-bottom: none !important; }
.super-th { padding: 4px 8px !important; border-bottom: 1px dashed var(--border-default); }
.meta-period-tag { background: var(--border-default); color: var(--text-main); padding: 1px 6px; border-radius: 4px; font-size: 10px; font-weight: 700; text-transform: uppercase; }
.th-grading-name { padding-top: 6px !important; }

/* Alertas de Feedback */
.form-alert { display:flex; align-items:center; gap:8px; font-size:13px; border-radius:var(--radius-md); padding:10px 14px; margin-bottom:1.25rem; }
.form-alert--success { background:var(--success-soft); color:var(--success); }
.form-alert--error   { background:var(--error-soft);   color:var(--error); }

.list-state { display:flex; align-items:center; justify-content:center; gap:10px; padding:3rem 1rem; border:1px dashed var(--border-default); border-radius:var(--radius-lg); color:var(--text-muted); font-size:14px; }

/* Diseño de Tablas Estructuradas */
.table-wrap { overflow-x:auto; border-radius:var(--radius-lg); border:1px solid var(--border-default); background:var(--bg-card-glass); backdrop-filter:blur(12px); }
.students-table { width:100%; border-collapse:collapse; font-size:13.5px; }
.students-table thead tr { border-bottom:1px solid var(--border-default); }
.students-table th { text-align:left; padding:12px 16px; font-size:11px; font-weight:600; letter-spacing:.8px; text-transform:uppercase; color:var(--text-muted); white-space:nowrap; }
.table-row { border-bottom:1px solid var(--border-default); transition:background .15s; }
.table-row:last-child { border-bottom:none; }
.table-row:hover { background:var(--primary-soft); }

/* ─── ESTILOS DE CAPTURA MASIVA ───────────────────────────────────────── */

/* Contenedor general de la tabla de captura */
.table-wrap {
  width: 100%;
  overflow-x: auto;
  margin-bottom: 1.25rem;
  border-radius: var(--radius-md);
}

.students-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 13.5px;
}

.students-table th {
  padding: 10px 14px;
  font-weight: 600;
  color: var(--text-muted);
  background: var(--primary-soft);
  border-bottom: 1.5px solid var(--border-default);
  text-transform: uppercase;
  font-size: 11px;
  letter-spacing: 0.5px;
}

.students-table td {
  padding: 10px 14px;
  border-bottom: 1px solid var(--border-default);
  color: var(--text-main);
  vertical-align: middle;
}

.table-row:hover {
  background-color: rgba(0, 0, 0, 0.012);
}

/* Nombre y Avatar del alumno en lista */
.td-name {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 500;
}

.student-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--navy-100, #e2e8f0);
  color: var(--navy-700, #334155);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 12px;
  flex-shrink: 0;
  overflow: hidden;
}

.student-table-avatar {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* Input específico de calificación masiva */
.score-input {
  width: 130px !important;
  text-align: center;
  font-weight: 600;
  margin: 0 auto;
}

/* Indicadores de estado de registro */
.score-indicator {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-main);
}

.score-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.badge-null {
  display: inline-block;
  font-size: 12px;
  color: var(--text-muted);
  background: var(--primary-soft);
  padding: 3px 8px;
  border-radius: 12px;
  font-weight: 400;
}

/* Footer de la sección de captura (Contador y Botones de Acción) */
.capture-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border-default);
  flex-wrap: wrap;
}

.summary-count {
  font-size: 12.5px;
  color: var(--text-muted);
  font-weight: 500;
}

.form-actions {
  display: flex;
  gap: 0.75rem;
  align-items: center;
}

/* ─── CÓDIGOS DE COLOR PARA CALIFICACIONES ────────────────────────────── */
.score--excellent {
  background-color: rgba(16, 185, 129, 0.08) !important;
  color: #047857 !important;
  border-color: rgba(16, 185, 129, 0.3) !important;
}
.score-dot.score--excellent { background-color: #10b981 !important; }

.score--good {
  background-color: rgba(59, 130, 246, 0.08) !important;
  color: #1d4ed8 !important;
  border-color: rgba(59, 130, 246, 0.3) !important;
}
.score-dot.score--good { background-color: #3b82f6 !important; }

.score--regular {
  background-color: rgba(245, 158, 11, 0.08) !important;
  color: #b45309 !important;
  border-color: rgba(245, 158, 11, 0.3) !important;
}
.score-dot.score--regular { background-color: #f59e0b !important; }

.score--low {
  background-color: rgba(239, 68, 68, 0.08) !important;
  color: #b91c1c !important;
  border-color: rgba(239, 68, 68, 0.3) !important;
}
.score-dot.score--low { background-color: #ef4444 !important; }

.score--neutral {
  background-color: #fff !important;
  color: var(--text-main);
}
.score-dot.score--neutral { background-color: var(--text-muted) !important; }
</style>