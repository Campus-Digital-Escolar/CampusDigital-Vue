<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { useApi } from '@/composables/useApi'
import {
  UserPlus, X, Loader, User, Plus, Pencil, ChevronRight, BookOpen, Save, Search, SlidersHorizontal, Briefcase
} from 'lucide-vue-next'
import { Assignment, EducationalLevel, Group, Subject, Teacher, UserAccount, JobPosition } from "@/types/types";

// ── Estado de Catálogos y Pestaña Activa ──────────────────────────────────────
const jobPositionsCatalog = ref<JobPosition[]>([])
const activeDepartmentTab = ref<string>('TODOS')

const titlesCatalog = ['Dir.', 'Lic.', 'Prof.', 'Ing.', 'Dr.', 'Mtr.']

// ── Variables Reactivas y Elementos del DOM ─────────────────────────────────
const showForm = ref<boolean>(false)
const submitting = ref<boolean>(false)
const photoInput = ref<HTMLInputElement | null>(null)
const photoInputEdit = ref<HTMLInputElement | null>(null)
const hasAccount = ref<boolean>(false)
const photoFile = ref<File | null>(null)
const photoPreviewUrl = ref<string | null>(null)

// ── Estado de la lista y catálogos de apoyo ──
const searchQuery   = ref<string>('')
const loadingList   = ref<boolean>(false)
const teachers = ref<Teacher[]>([])
const usersCatalog = ref<UserAccount[]>([])
const groupsCatalog = ref<Group[]>([])
const subjectsCatalog = ref<Subject[]>([])
const educationalLevelsCatalog = ref<EducationalLevel[]>([])

// Niveles seleccionados para filtrar grupos/materias en cada formulario
const selectedLevelCreate = ref<number | string>('')
const selectedLevelEdit = ref<number | string>('')

// Modales de Vista y Edición
const showProfileModal = ref<boolean>(false)
const showEditModal = ref<boolean>(false)
const selectedTeacher = ref<Teacher | null>(null)
const activeTab = ref<string>('basic')

const tempAssignment = reactive<Assignment>({
  group_id: '',
  subject_id: ''
})

const form = reactive<{
  user_id: string | number;
  name: string;
  lastname: string;
  title: string;
  profession: string;
  job_position_id: string | number;
  groups: Assignment[];
}>({
  user_id: '',
  name: '',
  lastname: '',
  title: '',
  profession: '',
  job_position_id: '',
  groups: []
})

// Formulario reactivo para la edición de perfil
const editForm = reactive<{
  id: number | null;
  name: string,
  lastname: string,
  title: string;
  profession: string;
  job_position_id: string | number;
  groups: Assignment[];
}>({
  id: null,
  name: '',
  lastname: '',
  title: '',
  profession: '',
  job_position_id: '',
  groups: []
})

// ── Filtros Avanzados ─────────────────────────────────────────────────────
const showFilterPopover = ref<boolean>(false)
const filters = reactive({
  group_id: '',
  educational_level_id: '',
  subject_id: ''
})

function clearFilters() {
  filters.group_id = ''
  filters.educational_level_id = ''
  filters.subject_id = ''
}

const hasActiveFilters = computed(() => {
  return !!(filters.group_id || filters.educational_level_id || filters.subject_id)
})

const uniqueGroupsCatalog = computed(() => {
  const labelsSet = new Set<string>()

  groupsCatalog.value.forEach(group => {
    const gradeName = group.grade?.name || ''
    const section = group.section || ''
    const label = `${gradeName} ${section}`.trim() || group.full_group

    if (label) {
      labelsSet.add(label)
    }
  })

  return Array.from(labelsSet).map(label => ({
    label,
    value: label
  }))
})

// ── Tabs Dinámicos por Departamento ─────────────────────────────────────────
const departmentTabs = computed(() => {
  const departments = new Set<string>()
  jobPositionsCatalog.value.forEach(pos => {
    if (pos.department) departments.add(pos.department)
  })
  return ['TODOS', ...Array.from(departments)]
})


// ── Computed Properties (Filtrado del Toolbar) ──────────────────────────────
const filteredTeachers = computed<Teacher[]>(() => {
  return teachers.value.filter(t => {
    const query = searchQuery.value.toLowerCase().trim()
    const fullName = (t.full_name || '').toLowerCase()
    const matchesSearch = !query || fullName.includes(query) || String(t.id).includes(query)

    if (!matchesSearch) return false

    if (activeDepartmentTab.value !== 'TODOS') {
      const teacherDept = t.job_position?.department || 'Sin Departamento'
      if (teacherDept !== activeDepartmentTab.value) return false
    }

    if (filters.educational_level_id) {
      const targetLevelId = Number(filters.educational_level_id)
      const hasLevel = t.assignments?.some(a =>
          a.group?.educational_level?.id === targetLevelId
      )
      if (!hasLevel) return false
    }

    if (filters.group_id) {
      const targetGroupLabel = filters.group_id
      const hasGroup = t.assignments?.some(a => {
        const gradeName = a.group?.grade?.name || ''
        const section = a.group?.section || ''
        const groupLabel = `${gradeName} ${section}`.trim() || a.group?.full_group

        return groupLabel === targetGroupLabel
      })
      if (!hasGroup) return false
    }

    if (filters.subject_id) {
      const targetSubjectId = Number(filters.subject_id)
      const hasSubject = t.assignments?.some(a => a.subject_id === targetSubjectId)
      if (!hasSubject) return false
    }

    return true
  })
})

function isAcademicPosition(jobPositionId?: number | string | null): boolean {
  if (!jobPositionId) return false
  const position = jobPositionsCatalog.value.find(p => p.id === Number(jobPositionId))
  if (!position) return false
  const dept = (position.department || '').toLowerCase()
  const name = (position.name || '').toLowerCase()
  return dept.includes('acadé') || name.includes('docente') || name.includes('profesor')
}

// Grupos y Materias filtrados por nivel en REGISTRO
const filteredGroupsCreate = computed<Group[]>(() => {
  if (!selectedLevelCreate.value) return []
  return groupsCatalog.value.filter(g => g.educational_level?.id === Number(selectedLevelCreate.value))
})

const filteredSubjectsCreate = computed<Subject[]>(() => {
  if (!selectedLevelCreate.value) return []
  const levelObj = educationalLevelsCatalog.value.find(l => l.id === Number(selectedLevelCreate.value))
  if (!levelObj) return []
  return subjectsCatalog.value.filter(s =>
      s.educational_level?.toLowerCase() === levelObj.name.toLowerCase()
  )
})

// Grupos y Materias filtrados por nivel en EDICIÓN
const filteredGroupsEdit = computed<Group[]>(() => {
  if (!selectedLevelEdit.value) return []
  return groupsCatalog.value.filter(g => g.educational_level?.id === Number(selectedLevelEdit.value))
})

const filteredSubjectsEdit = computed<Subject[]>(() => {
  if (!selectedLevelEdit.value) return []
  const levelObj = educationalLevelsCatalog.value.find(l => l.id === Number(selectedLevelEdit.value))
  if (!levelObj) return []
  return subjectsCatalog.value.filter(s =>
      s.educational_level?.toLowerCase() === levelObj.name.toLowerCase()
  )
})

// Handler para resetear selección cuando cambia el nivel en Registro
function onLevelCreateChange(): void {
  tempAssignment.group_id = ''
  tempAssignment.subject_id = ''
}

// Handler para resetear selección cuando cambia el nivel en Edición
function onLevelEditChange(): void {
  tempAssignment.group_id = ''
  tempAssignment.subject_id = ''
}

// ── Acciones de Fotografía ──────────────────────────────────────────────────
function triggerPhotoInput(mode: 'create' | 'edit' = 'create'): void {
  if (mode === 'edit') {
    photoInputEdit.value?.click()
  } else {
    photoInput.value?.click()
  }
}

function handlePhotoChange(event: Event, mode: 'create' | 'edit' = 'create'): void {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return

  photoFile.value = file
  photoPreviewUrl.value = URL.createObjectURL(file)
}

function removePhoto(): void {
  photoFile.value = null
  photoPreviewUrl.value = null
  if (photoInput.value) photoInput.value.value = ''
  if (photoInputEdit.value) photoInputEdit.value.value = ''
}

// ── Asignaciones Dinámicas ──────────────────────────────────────────────────
function addAssignment(mode: 'create' | 'edit' = 'create'): void {
  if (!tempAssignment.group_id || !tempAssignment.subject_id) return

  const targetGroups = mode === 'edit' ? editForm.groups : form.groups;

  targetGroups.push({
    group_id: Number(tempAssignment.group_id),
    subject_id: Number(tempAssignment.subject_id)
  })

  tempAssignment.group_id = ''
  tempAssignment.subject_id = ''
}

function removeAssignment(index: number, mode: 'create' | 'edit' = 'create'): void {
  const targetGroups = mode === 'edit' ? editForm.groups : form.groups;
  targetGroups.splice(index, 1)
}

function getGroupNameWithLevel(id: number | string): string {
  const g = groupsCatalog.value.find(group => group.id === Number(id))
  if (!g) return 'Grupo'
  const groupLabel = g.full_group || (g.grade ? `${g.grade.name} '${g.section}'` : `Sección ${g.section}`)
  const levelName = g.educational_level?.name

  return levelName ? `${groupLabel} — ${levelName}` : groupLabel
}

function getSubjectName(id: number | string): string {
  return subjectsCatalog.value.find(s => s.id === Number(id))?.name || 'Materia'
}

// ── Modales Operaciones ────────────────────────────────────────────────────
function openProfileModal(teacher: Teacher): void {
  selectedTeacher.value = teacher
  activeTab.value = 'basic'
  showProfileModal.value = true
}

function closeProfileModal(): void {
  selectedTeacher.value = null
  showProfileModal.value = false
}

function openEditModal(teacher: Teacher): void {
  selectedTeacher.value = teacher
  editForm.id = teacher.id
  editForm.title = teacher.title || 'Lic.'
  editForm.name = teacher.name || ''
  editForm.lastname = teacher.lastname || ''
  editForm.job_position_id = teacher.job_position_id || ''
  editForm.profession = teacher.profession || ''

  selectedLevelEdit.value = ''
  tempAssignment.group_id = ''
  tempAssignment.subject_id = ''

  editForm.groups = teacher.assignments ? teacher.assignments.map(a => ({
    group_id: a.group_id,
    subject_id: a.subject_id
  })) : []

  removePhoto()
  showEditModal.value = true
}

function closeEditModal(): void {
  selectedTeacher.value = null
  removePhoto()
  showEditModal.value = false
}

// ── Guardar Docente (FormData) ──────────────────────────────────────────────
async function saveTeacher(): Promise<void> {
  if (!form.name || !form.lastname) {
    alert('Por favor, introduce el nombre y apellidos del docente.')
    return
  }
  if (hasAccount.value && !form.user_id) {
    alert('Por favor, selecciona la cuenta de usuario correspondiente.')
    return
  }
  if (!form.profession) {
    alert('Por favor, completa la profesión o título.')
    return
  }

  submitting.value = true
  try {
    const formData = new FormData()
    formData.append('title', form.title)
    formData.append('name', form.name)
    formData.append('lastname', form.lastname)
    formData.append('job_position_id', String(form.job_position_id))
    formData.append('profession', form.profession)

    if (hasAccount.value && form.user_id) {
      formData.append('user_id', String(form.user_id))
    } else {
      formData.append('user_id', '')
    }

    if (photoFile.value) {
      formData.append('photo', photoFile.value)
    }

    form.groups.forEach((g, idx) => {
      formData.append(`groups[${idx}][group_id]`, String(g.group_id))
      formData.append(`groups[${idx}][subject_id]`, String(g.subject_id))
    })

    const { data, error } = await useApi('teachers').post(formData).json()

    if (error.value || !data.value?.status) {
      console.error('Error de API:', error.value, data.value)
      throw new Error(data.value?.message || 'Fallo al procesar el alta.')
    }

    alert('Profesor registrado con éxito.')
    cancelForm()
    await fetchTeachers()
  } catch (err: any) {
    alert(err.message)
  } finally {
    submitting.value = false
  }
}

async function updateTeacher(): Promise<void> {
  if (!editForm.profession) {
    alert('Por favor, completa la profesión o título.')
    return
  }

  submitting.value = true
  try {
    const formData = new FormData()
    formData.append('_method', 'PUT')
    formData.append('title', editForm.title)
    formData.append('name', editForm.name)
    formData.append('lastname', editForm.lastname)
    formData.append('job_position_id', String(editForm.job_position_id))
    formData.append('profession', editForm.profession)

    if (photoFile.value) {
      formData.append('photo', photoFile.value)
    }

    if (isAcademicPosition(editForm.job_position_id)) {
      editForm.groups.forEach((g, idx) => {
        formData.append(`groups[${idx}][group_id]`, String(g.group_id))
        formData.append(`groups[${idx}][subject_id]`, String(g.subject_id))
      })
    }

    const { data, error } = await useApi(`teachers/${editForm.id}`).post(formData).json()

    if (error.value || !data.value?.status) {
      throw new Error(data.value?.message || 'Fallo al actualizar el perfil.')
    }

    alert('Perfil actualizado con éxito.')
    closeEditModal()
    await fetchTeachers()
  } catch (err: any) {
    alert(err.message)
  } finally {
    submitting.value = false
  }
}

function cancelForm(): void {
  form.user_id = ''
  form.title = 'Lic.'
  form.name = ''
  form.lastname = ''
  form.job_position_id = ''
  form.profession = ''
  form.groups = []
  hasAccount.value = false
  removePhoto()
  showForm.value = false
}

// ── Carga de Catálogos ──────────────────────────────────
async function fetchCatalogs(): Promise<void> {
  try {
    const [resGroups, resLevels, resSubjects, resUsers, resPositions] = await Promise.all([
      useApi('groups').get().json<{ status: boolean; data?: Group[] }>(),
      useApi('educational-levels').get().json<{ status: boolean; data?: EducationalLevel[] }>(),
      useApi('subjects').get().json<{ status: boolean; data?: Subject[] }>(),
      useApi('users').get().json<{ status: boolean; data?: UserAccount[] }>(),
      useApi('job-positions').get().json<{ status: boolean; data?: JobPosition[] }>(),
    ])

    if (resGroups.data.value?.status) groupsCatalog.value = resGroups.data.value.data ?? []
    if (resLevels.data.value?.status) educationalLevelsCatalog.value = resLevels.data.value.data ?? []
    if (resSubjects.data.value?.status) subjectsCatalog.value = resSubjects.data.value.data ?? []
    if (resUsers.data.value?.status) usersCatalog.value = resUsers.data.value.data ?? []
    if (resPositions.data.value?.status) jobPositionsCatalog.value = resPositions.data.value.data ?? []

  } catch (e) {
    console.error('Error al cargar catálogos:', e)
  }
}

async function fetchTeachers(): Promise<void> {
  loadingList.value = true
  try {
    const { data } = await useApi('teachers').get().json<{ status: boolean; data?: Teacher[] }>()
    if (data.value?.status) {
      teachers.value = data.value.data ?? []
    }
  } catch (e) {
    console.error('Error al cargar docentes:', e)
  } finally {
    loadingList.value = false
  }
}

// Sincronización
onMounted(() => {
  fetchTeachers()
  fetchCatalogs()
})
</script>

<template>
  <div class="students-page">
    <!-- CABECERA DE PÁGINA -->
    <div class="page-header">
      <div class="page-header__left">
        <p class="page-eyebrow">Gestión Institucional</p>
        <h1 class="page-title">Registro de Personal y Docentes</h1>
      </div>
      <button class="btn btn-primary" @click="showForm = true" :disabled="showForm">
        <UserPlus :size="16" />
        Registrar Personal
      </button>
    </div>

    <!-- FORMULARIO DE REGISTRO (CREACIÓN) -->
    <Transition name="form-slide">
      <section v-if="showForm" class="form-panel glass-card">
        <div class="form-panel__header">
          <div>
            <h2 class="form-panel__title">Nuevo Expediente de Personal</h2>
            <p class="form-panel__sub">Completa los datos académicos, fotografía, puesto institucional y asignaciones.</p>
          </div>
          <button class="icon-close" type="button" @click="cancelForm">
            <X :size="18" />
          </button>
        </div>

        <form @submit.prevent="saveTeacher" novalidate>
          <fieldset class="form-section">
            <legend class="form-section__legend">Datos Personales y Puesto</legend>
            <div class="personal-section-container">

              <!-- Subida de Foto -->
              <div class="photo-upload-box">
                <label class="field-label">Fotografía</label>
                <div class="photo-preview-wrapper" @click="triggerPhotoInput('create')">
                  <img v-if="photoPreviewUrl" :src="photoPreviewUrl" class="avatar-preview-img" alt="Vista previa" />
                  <div v-else class="avatar-placeholder">
                    <User :size="24" class="placeholder-icon" />
                    <span>Subir foto</span>
                  </div>
                  <div class="photo-edit-overlay">
                    <span>Cambiar</span>
                  </div>
                </div>
                <input type="file" ref="photoInput" style="display: none" accept="image/*" @change="handlePhotoChange($event, 'create')" />
                <button v-if="photoPreviewUrl" type="button" class="btn-remove-photo" @click="removePhoto">Remover</button>
              </div>

              <!-- Campos Formulario -->
              <div class="form-grid fields-column">
                <div class="field" style="grid-column: span 1;">
                  <label class="field-label">Título <span class="req">*</span></label>
                  <select v-model="form.title" class="field-input">
                    <option v-for="t in titlesCatalog" :key="t" :value="t">{{ t }}</option>
                  </select>
                </div>

                <div class="field" style="grid-column: span 1;">
                  <label class="field-label">Nombre(s) <span class="req">*</span></label>
                  <input v-model="form.name" type="text" class="field-input" placeholder="Ej. Juan Carlos" />
                </div>

                <div class="field" style="grid-column: span 2;">
                  <label class="field-label">Apellidos <span class="req">*</span></label>
                  <input v-model="form.lastname" type="text" class="field-input" placeholder="Ej. Pérez Gómez" />
                </div>

                <div class="field" style="grid-column: span 2;">
                  <label class="field-label">Puesto Institucional <span class="req">*</span></label>
                  <select v-model="form.job_position_id" class="field-input">
                    <option value="" disabled>Selecciona un puesto...</option>
                    <option v-for="pos in jobPositionsCatalog" :key="pos.id" :value="pos.id">
                      {{ pos.name }} — {{ pos.department || 'General' }}
                    </option>
                  </select>
                </div>

                <div class="field" style="grid-column: span 2;">
                  <label class="field-label">Profesión / Licenciatura <span class="req">*</span></label>
                  <input v-model="form.profession" type="text" class="field-input" placeholder="Ej. Lic. en Educación Primaria" />
                </div>
              </div>
            </div>
          </fieldset>

          <!-- SECCIÓN DE GRUPOS/MATERIAS (SOLO SI ES PUESTO DOCENTE/ACADÉMICO) -->
          <fieldset v-if="isAcademicPosition(form.job_position_id)" class="form-section">
            <legend class="form-section__legend">Grupos y Materias Asignadas</legend>
            <p class="form-panel__sub" style="margin-bottom: 1.3rem">Selecciona el nivel educativo para filtrar los grupos y materias correspondientes.</p>

            <div class="assignment-builder">
              <div class="field" style="margin-bottom: 0.75rem;">
                <label class="field-label">Nivel Educativo</label>
                <select v-model="selectedLevelCreate" @change="onLevelCreateChange" class="field-input">
                  <option value="">Selecciona un nivel…</option>
                  <option v-for="lvl in educationalLevelsCatalog" :key="lvl.id" :value="lvl.id">
                    {{ lvl.name }}
                  </option>
                </select>
              </div>

              <div class="form-grid" style="grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; margin-bottom: 0.5rem;">
                <div class="field">
                  <label class="field-label">Grupo Escolar</label>
                  <select v-model="tempAssignment.group_id" class="field-input" :disabled="!selectedLevelCreate">
                    <option value="" disabled>{{ !selectedLevelCreate ? 'Elige nivel primero…' : 'Selecciona un grupo…' }}</option>
                    <option v-for="g in filteredGroupsCreate" :key="g.id" :value="g.id">
                      {{ g.full_group || (g.grade ? `${g.grade.name} '${g.section}'` : `Sección ${g.section}`) }}
                    </option>
                  </select>
                </div>

                <div class="field">
                  <label class="field-label">Materia / Asignatura</label>
                  <select v-model="tempAssignment.subject_id" class="field-input" :disabled="!selectedLevelCreate">
                    <option value="" disabled>{{ !selectedLevelCreate ? 'Elige nivel primero…' : 'Selecciona materia…' }}</option>
                    <option v-for="s in filteredSubjectsCreate" :key="s.id" :value="s.id">
                      {{ s.name }}
                    </option>
                  </select>
                </div>
              </div>

              <div style="display: flex; justify-content: flex-end; margin-top: 1rem;">
                <button type="button" class="btn btn-outline" style="height: 40px;" @click="addAssignment('create')">
                  <Plus :size="15" /> Asignar a la Lista
                </button>
              </div>

              <div v-if="form.groups.length > 0" class="assignments-list" style="margin-top: 1.25rem;">
                <p class="field-label" style="margin-bottom: 0.5rem;">Asignaciones añadidas:</p>
                <div style="display: flex; flex-wrap: wrap; gap: 0.5rem;">
                  <div v-for="(item, idx) in form.groups" :key="idx" class="assignment-chip">
                    <span>{{ getGroupNameWithLevel(item.group_id) }} — {{ getSubjectName(item.subject_id) }}</span>
                    <button type="button" class="btn-remove-chip" @click="removeAssignment(idx, 'create')">
                      <X :size="12" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </fieldset>

          <div class="form-actions">
            <button type="button" class="btn btn-outline" @click="cancelForm">Cancelar</button>
            <button type="submit" class="btn btn-primary" :disabled="submitting">
              <Loader v-if="submitting" :size="15" class="spin" />
              <span v-else>Registrar Personal</span>
            </button>
          </div>
        </form>
      </section>
    </Transition>

    <!-- NAVEGACIÓN POR PESTAÑAS DE DEPARTAMENTOS -->
    <div class="department-tabs-container">
      <button
          v-for="dept in departmentTabs"
          :key="dept"
          type="button"
          class="tab-btn"
          :class="{ 'tab-btn--active': activeDepartmentTab === dept }"
          @click="activeDepartmentTab = dept"
      >
        {{ dept }}
      </button>
    </div>

    <!-- SECCIÓN DE LISTADO Y FILTROS -->
    <div class="list-section">
      <div class="list-toolbar">
        <div class="toolbar-left-actions">
          <div class="search-wrap">
            <Search :size="15" class="search-icon" />
            <input
                v-model="searchQuery"
                type="search"
                class="field-input search-input"
                placeholder="Buscar por nombre o apellido…"
                aria-label="Buscar personal"
            />
          </div>

          <!-- FILTROS AVANZADOS POPOVER -->
          <div class="filter-popover-container">
            <button
                type="button"
                class="btn btn-outline btn-filter"
                :class="{ 'btn-filter--active': hasActiveFilters }"
                @click="showFilterPopover = !showFilterPopover"
            >
              <SlidersHorizontal :size="15" />
              <span>Filtrar</span>
              <span v-if="hasActiveFilters" class="filter-indicator-dot"></span>
            </button>

            <Transition name="fade">
              <div v-if="showFilterPopover" class="filter-dropdown-card glass-card">
                <div class="filter-dropdown-header">
                  <div class="filter-dropdown-header__left">
                    <span class="filter-dropdown-title">Filtros Avanzados</span>
                    <button type="button" class="btn-clear-filters" @click="clearFilters" v-if="hasActiveFilters">
                      Limpiar
                    </button>
                  </div>
                  <button type="button" class="icon-close btn-ghost filter-close-btn" @click="showFilterPopover = false" aria-label="Cerrar filtros">
                    <X :size="16" />
                  </button>
                </div>

                <div class="filter-dropdown-body">
                  <div class="field">
                    <label class="field-label" for="filter_level">Nivel Educativo</label>
                    <select id="filter_level" v-model="filters.educational_level_id" class="field-input">
                      <option value="">Todos los niveles</option>
                      <option v-for="level in educationalLevelsCatalog" :key="level.id" :value="level.id">
                        {{ level.name }}
                      </option>
                    </select>
                  </div>

                  <div class="field">
                    <label class="field-label" for="filter_group">Grupo Escolar</label>
                    <select id="filter_group" v-model="filters.group_id" class="field-input">
                      <option value="">Todos los grupos</option>
                      <option v-for="group in uniqueGroupsCatalog" :key="group.value" :value="group.value">
                        {{ group.label }}
                      </option>
                    </select>
                  </div>

                  <div class="field">
                    <label class="field-label" for="filter_subject">Materia Impartida</label>
                    <select id="filter_subject" v-model="filters.subject_id" class="field-input">
                      <option value="">Todas las materias</option>
                      <option v-for="s in subjectsCatalog" :key="s.id" :value="s.id">
                        {{ s.name }}
                      </option>
                    </select>
                  </div>
                </div>
              </div>
            </Transition>
          </div>
        </div>

        <span class="list-count">
          {{ filteredTeachers.length }} registro{{ filteredTeachers.length !== 1 ? 's' : '' }}
        </span>
      </div>

      <!-- ESTADOS DE LISTADO -->
      <div v-if="loadingList" class="list-state">
        <Loader :size="22" class="spin" />
        <span>Consultando directorio de personal…</span>
      </div>

      <div v-else-if="filteredTeachers.length === 0" class="list-state">
        <p v-if="searchQuery">Sin resultados para "<strong>{{ searchQuery }}</strong>"</p>
        <p v-else>No hay personal registrado en este departamento.</p>
      </div>

      <!-- TABLA PRINCIPAL DE PERSONAL -->
      <div v-else class="table-wrap">
        <table class="students-table">
          <thead>
          <tr>
            <th>Título</th>
            <th>Personal</th>
            <th>Puesto / Cargo</th>
            <th>Departamento</th>
            <th v-if="activeDepartmentTab === 'TODOS' || activeDepartmentTab.toLowerCase().includes('acadé')">
              Grupos e Impartición
            </th>
            <th class="td-action-header"><span class="sr-only">Acciones</span></th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="t in filteredTeachers" :key="t.id" class="table-row">
            <td><span class="badge-title">{{ t.title || '—' }}</span></td>
            <td class="td-name">
              <img v-if="t.photo_url" :src="t.photo_url" class="student-table-avatar" alt="Foto" />
              <span v-else class="student-avatar">{{ t.name?.charAt(0) }}{{ t.lastname?.charAt(0) }}</span>
              {{ t.lastname }} {{ t.name }}
            </td>
            <td>{{ t.job_position?.name || 'Sin Asignar' }}</td>
            <td>{{ t.job_position?.department || 'General' }}</td>

            <!-- MUESTRA DE GRUPOS SOLO EN CONTEXTO ACADÉMICO -->
            <td v-if="activeDepartmentTab === 'TODOS' || activeDepartmentTab.toLowerCase().includes('acadé')">
              <template v-if="isAcademicPosition(t.job_position_id)">
                <div v-if="t.assignments && t.assignments.length > 0" class="assignments-grid">
                    <span v-for="a in t.assignments" :key="a.id" class="badge-assignment">
                      {{ a.group?.full_group }} ({{a.group?.educational_level.name }}) — <span style="color: var(--text-muted);">{{ a.subject?.name || 'Sin Materia' }}</span>
                    </span>
                </div>
                <span v-else class="badge-null">Sin materias</span>
              </template>
              <template v-else>
                <span class="badge-null" style="opacity: 0.6">N/A (Administrativo)</span>
              </template>
            </td>

            <td class="td-action">
              <div class="actions-wrapper">
                <button class="row-action btn-ghost" type="button" title="Editar perfil" @click="openEditModal(t)">
                  <Pencil :size="15" />
                </button>
                <button class="row-action btn-ghost" type="button" title="Ver Expediente" @click="openProfileModal(t)">
                  <ChevronRight :size="18" />
                </button>
              </div>
            </td>
          </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- MODAL 1: EXPEDIENTE DIGITAL (VER DETALLES) -->
    <Transition name="fade">
      <div v-if="showProfileModal" class="modal-overlay" @click.self="closeProfileModal">
        <div class="modal-card glass-card">
          <div class="modal-header">
            <div class="modal-student-identity">
              <img v-if="selectedTeacher?.photo_url" :src="selectedTeacher.photo_url" class="modal-big-avatar-img" alt="Foto" />
              <div v-else class="big-avatar">{{ selectedTeacher?.name?.charAt(0) }}</div>

              <div>
                <h2 class="modal-title">{{ selectedTeacher?.title }} {{ selectedTeacher?.full_name }}</h2>
                <p class="modal-subtitle">{{ selectedTeacher?.job_position?.name }} — {{ selectedTeacher?.job_position?.department }}</p>
              </div>
            </div>
            <button class="icon-close btn-ghost" type="button" @click="closeProfileModal">
              <X :size="18" />
            </button>
          </div>

          <nav class="modal-tabs">
            <button type="button" class="tab-link" :class="{ 'tab-link--active': activeTab === 'basic' }" @click="activeTab = 'basic'">
              <User :size="14" /> Datos Generales
            </button>
            <button v-if="isAcademicPosition(selectedTeacher?.job_position_id)" type="button" class="tab-link" :class="{ 'tab-link--active': activeTab === 'assignments' }" @click="activeTab = 'assignments'">
              <BookOpen :size="14" /> Carga Horaria / Materias
            </button>
          </nav>

          <div class="modal-body" v-if="selectedTeacher">
            <div v-if="activeTab === 'basic'" class="tab-content-pane">
              <div class="form-grid">
                <div class="field field--full">
                  <label class="field-label">Nombre Completo</label>
                  <input type="text" :value="`${selectedTeacher.title || ''} ${selectedTeacher.full_name}`" class="field-input" readonly />
                </div>
                <div class="field field--full">
                  <label class="field-label">Profesión / Grado Académico</label>
                  <input type="text" :value="selectedTeacher.profession" class="field-input" readonly />
                </div>
                <div class="field" style="grid-column: span 2;">
                  <label class="field-label">Puesto Institucional</label>
                  <input type="text" :value="selectedTeacher.job_position?.name || 'No asignado'" class="field-input" readonly />
                </div>
                <div class="field" style="grid-column: span 2;">
                  <label class="field-label">Departamento</label>
                  <input type="text" :value="selectedTeacher.job_position?.department || 'General'" class="field-input" readonly />
                </div>
              </div>
            </div>

            <div v-if="activeTab === 'assignments'" class="tab-content-pane">
              <p class="section-notice">Asignaciones vigentes en el ciclo escolar activo.</p><br>
              <div v-if="!selectedTeacher.assignments || selectedTeacher.assignments.length === 0" class="list-state">
                No tiene asignaciones de materias en este periodo.
              </div>
              <div v-else class="assignments-grid" style="gap: 0.75rem;">
                <div v-for="a in selectedTeacher.assignments" :key="a.id" class="assignment-chip" style="width: 100%; justify-content: space-between;">
                  <span style="font-weight: 600;">{{ a.group?.full_group }} - {{ a.group?.educational_level?.name }}</span>
                  <span style="opacity: 0.85;">{{ a.subject?.name }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-outline" @click="closeProfileModal">Cerrar Expediente</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- MODAL 2: EDITAR EXPEDIENTE/PERFIL -->
    <Transition name="fade">
      <div v-if="showEditModal" class="modal-overlay" @click.self="closeEditModal">
        <div class="modal-card glass-card">
          <div class="modal-header">
            <div class="modal-student-identity">
              <div class="photo-preview-wrapper" @click="triggerPhotoInput('edit')">
                <img v-if="photoPreviewUrl || selectedTeacher?.photo_url" :src="(photoPreviewUrl || selectedTeacher?.photo_url)!" class="avatar-preview-img" alt="Foto" />
                <div v-else class="big-avatar">{{ selectedTeacher?.name?.charAt(0) }}</div>
                <div class="photo-edit-overlay">
                  <Pencil :size="14" />
                </div>
              </div>
              <input type="file" ref="photoInputEdit" style="display: none" accept="image/*" @change="handlePhotoChange($event, 'edit')" />

              <div>
                <h2 class="modal-title">{{ selectedTeacher?.title }} {{ selectedTeacher?.full_name }}</h2>
                <p class="modal-subtitle">Edición de Expediente de Personal</p>
              </div>
            </div>
            <button class="icon-close btn-ghost" type="button" @click="closeEditModal">
              <X :size="18" />
            </button>
          </div>

          <nav class="modal-tabs">
            <button type="button" class="tab-link" :class="{ 'tab-link--active': activeTab === 'basic' }" @click="activeTab = 'basic'">
              <User :size="14" /> Datos Generales
            </button>
            <button v-if="isAcademicPosition(editForm.job_position_id)" type="button" class="tab-link" :class="{ 'tab-link--active': activeTab === 'assignments' }" @click="activeTab = 'assignments'">
              <BookOpen :size="14" /> Carga Horaria / Materias
            </button>
          </nav>

          <form @submit.prevent="updateTeacher">
            <div class="modal-body" v-if="selectedTeacher">
              <!-- PESTAÑA DATOS GENERALES -->
              <div v-if="activeTab === 'basic'" class="tab-content-pane">
                <div class="form-grid" style="grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem;">
                  <div class="field" style="grid-column: span 1;">
                    <label class="field-label">Título <span class="req">*</span></label>
                    <select v-model="editForm.title" class="field-input">
                      <option v-for="t in titlesCatalog" :key="t" :value="t">{{ t }}</option>
                    </select>
                  </div>

                  <div class="field" style="grid-column: span 1;">
                    <label class="field-label">Nombre(s) <span class="req">*</span></label>
                    <input v-model="editForm.name" type="text" class="field-input" />
                  </div>

                  <div class="field" style="grid-column: span 2;">
                    <label class="field-label">Apellidos <span class="req">*</span></label>
                    <input v-model="editForm.lastname" type="text" class="field-input" />
                  </div>

                  <div class="field" style="grid-column: span 2;">
                    <label class="field-label">Puesto Institucional <span class="req">*</span></label>
                    <select v-model="editForm.job_position_id" class="field-input">
                      <option value="" disabled>Selecciona puesto...</option>
                      <option v-for="pos in jobPositionsCatalog" :key="pos.id" :value="pos.id">
                        {{ pos.name }} — {{ pos.department || 'General' }}
                      </option>
                    </select>
                  </div>

                  <div class="field" style="grid-column: span 2;">
                    <label class="field-label">Profesión / Grado Académico <span class="req">*</span></label>
                    <input v-model="editForm.profession" type="text" class="field-input" />
                  </div>
                </div>
              </div>

              <!-- PESTAÑA CARGA HORARIA / MATERIAS -->
              <div v-if="activeTab === 'assignments' && isAcademicPosition(editForm.job_position_id)" class="tab-content-pane">
                <div class="assignment-builder" style="border: 1px solid var(--border-default); padding: 1rem; border-radius: var(--radius-md); background: rgba(0,0,0,0.02);">
                  <p class="field-label" style="margin-bottom: 0.75rem; font-weight: 600;">Actualizar asignación de materias</p>

                  <div class="field" style="margin-bottom: 0.75rem;">
                    <label class="field-label">Nivel Educativo</label>
                    <select v-model="selectedLevelEdit" @change="onLevelEditChange" class="field-input">
                      <option value="">Selecciona nivel para filtrar…</option>
                      <option v-for="lvl in educationalLevelsCatalog" :key="lvl.id" :value="lvl.id">{{ lvl.name }}</option>
                    </select>
                  </div>

                  <div class="form-grid" style="grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem;">
                    <div class="field">
                      <select v-model="tempAssignment.group_id" class="field-input" :disabled="!selectedLevelEdit">
                        <option value="" disabled>Grupo…</option>
                        <option v-for="g in filteredGroupsEdit" :key="g.id" :value="g.id">
                          {{ g.full_group || (g.grade ? `${g.grade.name} '${g.section}'` : `Sección ${g.section}`) }}
                        </option>
                      </select>
                    </div>

                    <div class="field">
                      <select v-model="tempAssignment.subject_id" class="field-input" :disabled="!selectedLevelEdit">
                        <option value="" disabled>Materia…</option>
                        <option v-for="s in filteredSubjectsEdit" :key="s.id" :value="s.id">{{ s.name }}</option>
                      </select>
                    </div>
                  </div>

                  <div style="display: flex; justify-content: flex-end; margin-top: 1rem;">
                    <button type="button" class="btn btn-primary" style="height: 40px;" @click="addAssignment('edit')">
                      <Plus :size="14" /> Vincular Asignación
                    </button>
                  </div>

                  <div v-if="editForm.groups.length > 0" style="margin-top: 1.5rem;">
                    <div style="display: flex; flex-direction: column; gap: 0.35rem;">
                      <div v-for="(item, idx) in editForm.groups" :key="idx" class="assignment-chip" style="justify-content: space-between; padding: 6px 12px;">
                        <span style="font-size: 12px;">{{ getGroupNameWithLevel(item.group_id) }} — {{ getSubjectName(item.subject_id) }}</span>
                        <button type="button" class="btn-remove-chip" @click="removeAssignment(idx, 'edit')">
                          <X :size="12" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-outline" @click="closeEditModal">Cancelar</button>
              <button type="submit" class="btn btn-primary" :disabled="submitting">
                <Loader v-if="submitting" :size="15" class="spin" />
                <span v-else>Guardar Cambios</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
select.field-input {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%234A6FA5' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  padding-right: 32px;
  cursor: pointer;
}

/* Clases específicas del flujo interno de asignaciones */
.assignments-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}
.badge-assignment {
  background: var(--neutral-100);
  border: 1px solid var(--border-default);
  padding: 3px 8px;
  font-size: 11.5px;
  border-radius: 4px;
  display: inline-block;
}
.assignment-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--primary-soft);
  color: var(--primary);
  padding: 6px 12px;
  border-radius: var(--radius-sm);
  font-size: 12.5px;
}
.btn-remove-chip {
  border: none;
  background: transparent;
  color: var(--primary);
  cursor: pointer;
  display: flex;
  align-items: center;
}
/* ── ESTILOS EXCLUSIVOS DEL MODAL (PERFIL EXPEDIENTE) ── */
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
  max-width: 680px;
  background: #fff;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-default);
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.15);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.modal-header {
  padding: 1.5rem;
  border-bottom: 1px solid var(--border-default);
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}
.modal-student-identity {
  display: flex;
  align-items: center;
  gap: 14px;
}
.big-avatar {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: var(--navy-300, #244d8a);
  color: #fff;
  font-weight: 700;
  font-size: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-transform: uppercase;
}
.modal-title {
  margin: 0;
  font-size: 1.3rem;
  font-weight: 700;
  color: var(--text-main);
}
.modal-subtitle {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--text-muted);
}
.modal-tabs {
  display: flex;
  background: var(--neutral-100, #f8fafc);
  padding: 0 1rem;
  border-bottom: 1px solid var(--border-default);
  gap: 8px;
}
.tab-link {
  border: none;
  background: transparent;
  padding: 12px 14px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-muted);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  position: relative;
  transition: color 0.2s;
}
.tab-link:hover {
  color: var(--text-main);
}
.tab-link--active {
  color: var(--navy-300, #244d8a);
  font-weight: 600;
}
.tab-link--active::after {
  content: '';
  position: absolute;
  bottom: -1px;
  left: 0;
  width: 100%;
  height: 2px;
  background: var(--navy-300, #244d8a);
}
.modal-body {
  padding: 1.5rem;
  max-height: 380px;
  overflow-y: auto;
}
.section-notice {
  font-size: 12.5px;
  color: var(--text-muted);
  margin-top: 0;
  margin-bottom: 1.25rem;
  line-height: 1.4;
}

.modal-footer {
  padding: 1rem 1.5rem;
  border-top: 1px solid var(--border-default);
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  background: var(--neutral-100, #f8fafc);
}

.modal-big-avatar-img {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  object-fit: cover;
}

.personal-section-container {
  display: flex;
  gap: 2rem;
  flex-wrap: wrap;
}

.fields-column {
  flex: 1;
  min-width: 250px;
}
.photo-upload-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 160px;
  margin: 0 auto;
}

.photo-preview-wrapper {
  position: relative;
  width: 110px;
  height: 110px;
  border-radius: 50%;
  border: 2px dashed var(--border-default);
  cursor: pointer;
  overflow: hidden;
  background: var(--neutral-100);
  transition: border-color .18s, transform .15s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.photo-preview-wrapper:hover {
  border-color: var(--navy-300);
  transform: scale(1.02);
}

.avatar-preview-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 11px;
  color: var(--text-muted);
}

.placeholder-icon {
  color: var(--border-strong);
  margin-bottom: 4px;
}

.btn-remove-photo {
  border: none;
  background: transparent;
  color: var(--error);
  font-size: 11px;
  cursor: pointer;
}

.student-table-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.modal-big-avatar-img {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  object-fit: cover;
}

.photo-edit-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(15, 23, 42, 0.4);
  color: #fff;
  opacity: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: opacity 0.2s;
}

.photo-preview-wrapper:hover .photo-edit-overlay {
  opacity: 1;
}

.students-page {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding-bottom: 2rem;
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
  color: var(--text-muted);
  margin: 0 0 4px;
}
.page-title {
  font-size: 1.6rem;
  font-weight: 700;
  color: var(--text-main);
  margin: 0;
  letter-spacing: -0.4px;
}
.form-panel {
  padding: 1.75rem;
}
.form-panel__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.25rem;
}
.form-panel__title {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--text-main);
  margin: 0 0 4px;
}
.form-panel__sub {
  font-size: 12.5px;
  color: var(--text-muted);
  margin: 0;
  line-height: 1.5;
  max-width: 520px;
}
.icon-close {
  width: 32px;
  height: 32px;
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  cursor: pointer;
  border: none;
  color: var(--text-muted);
  background: transparent;
  transition: background .18s, color .18s;
}
.icon-close:hover {
  background: var(--error-soft);
  color: var(--error);
}
.form-alert {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  border-radius: var(--radius-md);
  padding: 10px 14px;
  margin-bottom: 1.25rem;
}
.form-alert--success {
  background: var(--success-soft);
  color: var(--success);
}
.form-alert--error {
  background: var(--error-soft);
  color: var(--error);
}
.form-section {
  border: none;
  padding: 0;
  margin-bottom: 1.75rem;
}
.form-section__legend {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  color: var(--text-muted);
  padding: 0;
  margin-bottom: 0.85rem;
  display: block;
  width: 100%;
  border-bottom: 1px solid var(--border-default);
  padding-bottom: 6px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem 1.25rem;
}
@media (min-width: 768px) {
  .form-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.field--full {
  grid-column: 1 / -1;
}


.req {
  color: var(--error);
  margin-left: 2px;
}
.field-input {
  height: 40px;
  padding: 0 12px;
  border: 1.5px solid var(--border-default);
  border-radius: var(--radius-md);
  font-size: 13.5px;
  color: var(--text-main);
  background: var(--neutral-100);
  outline: none;
  transition: border-color .18s, box-shadow .18s;
  width: 100%;
  font-family: inherit;
}
.field-input:focus {
  border-color: var(--navy-300);
  box-shadow: 0 0 0 3px rgba(36, 77, 138, 0.1);
}
.field-input--error {
  border-color: var(--error);
  box-shadow: 0 0 0 3px var(--error-soft);
}
.field-input--mono {
  font-family: 'SF Mono', 'Fira Code', monospace;
  letter-spacing: .5px;
}
select.field-input {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%234A6FA5' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  padding-right: 32px;
  cursor: pointer;
}
.field-err {
  font-size: 11px;
  color: var(--error);
  margin: 0;
}
.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  padding-top: 0.5rem;
  border-top: 1px solid var(--border-default);
  margin-top: 0.5rem;
}
.list-section {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.list-toolbar {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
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
  color: var(--text-muted);
  pointer-events: none;
}
.search-input {
  padding-left: 36px;
}
.list-count {
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
  margin-left: auto;
}

.list-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 3rem 1rem;
  border: 1px dashed var(--border-default);
  border-radius: var(--radius-lg);
  color: var(--text-muted);
  font-size: 14px;
}
.table-wrap {
  overflow-x: auto;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-default);
  background: var(--bg-card-glass);
  backdrop-filter: blur(12px);
}
.students-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
}
.students-table thead tr {
  border-bottom: 1px solid var(--border-default);
}
.students-table th {
  text-align: left;
  padding: 11px 16px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.8px;
  text-transform: uppercase;
  color: var(--text-muted);
  white-space: nowrap;
}
.table-row {
  border-bottom: 1px solid var(--border-default);
  transition: background .15s;
}
.table-row:last-child {
  border-bottom: none;
}
.table-row:hover {
  background: var(--primary-soft);
}
.students-table td {
  padding: 12px 16px;
  color: var(--text-main);
  vertical-align: middle;
}
.td-name {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 500;
  white-space: nowrap;
}
.student-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--primary-soft);
  color: var(--primary);
  font-size: 11px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  text-transform: uppercase;
}
.badge-null {
  color: var(--border-strong);
  font-size: 14px;
}
.spin {
  animation: spin .8s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}
.td-action {
  width: 90px;
  text-align: center;
  padding: 8px 16px !important;
}
.td-action-header {
  text-align: center !important;
  width: 90px;
}
.actions-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.row-action {
  width: 30px;
  height: 30px;
  border-radius: var(--radius-sm);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  cursor: pointer;
  color: var(--text-muted);
  background: transparent;
  transition: background .15s, color .15s;
}
.row-action:hover:has(svg[data-lucide="pencil"]) {
  background: var(--primary-soft);
  color: var(--primary);
}
.row-action:hover:has(svg[data-lucide="chevron-right"]) {
  background: var(--neutral-200, #f1f5f9);
  color: var(--text-main);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0,0,0,0); border: 0;
}

/* ==========================================================================
   FILTROS AVANZADOS
   ========================================================================== */
.toolbar-left-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.filter-popover-container {
  position: relative;
}

.btn-filter {
  height: 42px;
  position: relative;
  background-color: #F4F7FA;;
}

.btn-filter--active {
  border-color: #4A6FA5;
  background-color: #EEF2F8;
  color: #0C1E3D;
}

.filter-indicator-dot {
  position: absolute;
  top: -4px;
  right: -4px;
  width: 8px;
  height: 8px;
  background-color: #D97706;
  border-radius: 50%;
  border: 1.5px solid white;
}

.filter-dropdown-card {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  width: 280px;
  z-index: 40;
  padding: 14px;
}

.filter-dropdown-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  border-bottom: 1px solid #E2E8F0;
  padding-bottom: 8px;
  gap: 8px;
}

.filter-dropdown-header__left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.filter-dropdown-title {
  font-size: 13px;
  font-weight: 700;
  color: #0C1E3D;
}

.btn-clear-filters {
  background: transparent;
  border: none;
  font-size: 11px;
  font-weight: 600;
  color: #EF4444;
  cursor: pointer;
}

.filter-dropdown-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.filter-close-btn {
  padding: 4px;
  margin-right: -4px;
  color: #7A9CC5;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.filter-close-btn:hover {
  color: #EF4444;
}

/* ==========================================================================
   PESTAÑAS DE NAVEGACIÓN POR DEPARTAMENTO
   ========================================================================== */
.department-tabs-container {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-bottom: 1px solid var(--border-default);
  padding-bottom: 0px;
  overflow-x: auto;
  scrollbar-width: none; /* Oculta scrollbar en Firefox */
  margin-top: 1.5rem;
}

.department-tabs-container::-webkit-scrollbar {
  display: none; /* Oculta scrollbar en Chrome/Safari */
}

.tab-btn {
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  padding: 0.6rem 1rem;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-muted);
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.18s, border-color 0.18s;
  margin-bottom: -1px; /* Alinea el borde con el contenedor */
}

.tab-btn:hover {
  color: var(--text-main);
}

.tab-btn--active {
  color: var(--navy-300, #244d8a);
  border-bottom-color: var(--navy-300, #244d8a);
  font-weight: 600;
}
</style>