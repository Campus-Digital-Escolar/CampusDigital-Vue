<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { useApi } from '@/composables/useApi'
import {
  UserPlus, Search, ChevronRight, X, Check, AlertCircle, Loader, Pencil,
  User, Users, Award, Plus, Trash2, Download, Save, SlidersHorizontal, Eye, Printer, CheckCircle2
} from 'lucide-vue-next'
import {Group, Student, Diploma, AcademicPeriod, SchoolYear, GradingPeriod, School } from "@/types/types";
import DiplomaPreviewModal from "@/components/DiplomaPreviewModal.vue";
import {useAuthStore} from "@/stores/authStore";

interface StudentForm {
  school_id: string;
  name: string;
  lastname: string;
  birthday: string;
  gender: string;
  group_id: string;
}

// ── Variables Reactivas de Archivos e Inputs (DOM Refs) ──
const photoInputRegister = ref<HTMLInputElement | null>(null)
const photoInputEdit     = ref<HTMLInputElement | null>(null)

const photoFile          = ref<File | null>(null)
const photoPreviewUrl    = ref<string | null>(null)
const selectedLevelRegister = ref<string>('')
const selectedLevelEdit = ref<string>('')

// ── Estado de la lista y catálogos de apoyo ──
const searchQuery   = ref<string>('')
const students      = ref<Student[]>([])
const groupsCatalog = ref<Group[]>([])
const academicPeriods = ref<AcademicPeriod[]>([])
const schoolYears     = ref<SchoolYear[]>([])
const gradingPeriods  = ref<GradingPeriod[]>([])
const schoolsCatalog = ref<School[]>([])
const currentUser = ref<boolean>(true)
const loadingList   = ref<boolean>(false)

// ── Estado del formulario ──
const showForm    = ref<boolean>(false)
const submitting  = ref<boolean>(false)
const submitState = ref<'success' | 'error' | null>(null)
const submitMsg   = ref<string>('')

// ── Estado del Modal de Perfil / Edición Detallada ──────────────────────────
const showProfileModal = ref<boolean>(false)
const showEditModal    = ref<boolean>(false)
const activeTab        = ref<'basic' | 'tutor' | 'diplomas'>('basic')
const selectedStudent  = ref<Student | null>(null)
const savingProfile    = ref<boolean>(false)
const alertMessage = ref<{ type: 'success' | 'error'; text: string } | null>(null)

// ── Estado para DiplomaPreviewModal ─────────────────────────
const showDiplomaModal = ref<boolean>(false)
const diplomaModalMode = ref<'create' | 'edit'>('create')
const selectedDiplomaToEdit = ref<Diploma | null>(null)

const emptyForm = (): StudentForm => ({
  school_id:     '',
  name:          '',
  lastname:      '',
  birthday:      '',
  gender:        '',
  group_id:      '',
})

const form   = reactive<StudentForm>(emptyForm())
const errors = reactive<Record<string, string>>({})

const requiredFields: (keyof StudentForm)[] = ['name', 'lastname', 'birthday', 'gender', 'group_id']

function validate(): boolean {
  Object.keys(errors).forEach(k => delete errors[k])

  const dynamicRequiredFields = [...requiredFields]
  if (schoolsCatalog.value.length > 0) {
    dynamicRequiredFields.push('school_id')
  }

  dynamicRequiredFields.forEach(f => {
    if (!form[f]) errors[f] = 'Campo requerido'
  })

  return Object.keys(errors).length === 0
}

// ── Manejo de Fotografía ──────────────────────────────────────────────────────
function triggerPhotoInput(type: 'register' | 'edit'): void {
  if (type === 'register') {
    photoInputRegister.value?.click()
  } else {
    photoInputEdit.value?.click()
  }
}

function handlePhotoChange(event: Event, type: 'register' | 'edit'): void {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return

  photoFile.value = file
  photoPreviewUrl.value = URL.createObjectURL(file)
}

function removeSelectedPhoto(type: 'register' | 'edit'): void {
  photoFile.value = null
  photoPreviewUrl.value = null
  if (type === 'register' && photoInputRegister.value) photoInputRegister.value.value = ''
  if (type === 'edit' && photoInputEdit.value) photoInputEdit.value.value = ''
}

// ── Abrir Modales de Creación, Perfil y Edición ──────────────────────────────────────
function openRegisterModal() {
  if (!canCreate.value) {
    alert('No tienes permisos para registrar nuevos alumnos.')
    return
  }

  showForm.value = true
  alertMessage.value = null
}

function closeCreateModal(): void {
  showForm.value = false
  submitState.value = null
  alertMessage.value = null
  removeSelectedPhoto('register')
  selectedLevelRegister.value = ''
}

function openProfileModal(student: Student): void {
  selectedStudent.value = JSON.parse(JSON.stringify(student)) as Student

  if (selectedStudent.value) {
    if (!selectedStudent.value.tutor) {
      selectedStudent.value.tutor = { name: '', lastname: '', username: '', email: '' }
    }
    if (!selectedStudent.value.diplomas) {
      selectedStudent.value.diplomas = []
    }
  }

  activeTab.value = 'basic'
  showProfileModal.value = true
}

function closeProfileModal(): void {
  selectedStudent.value = null
  showProfileModal.value = false
}

const filteredGroupsCatalogForEdit = computed(() => {
  if (!selectedLevelEdit.value) return []
  return groupsCatalog.value.filter(group => {
    return group.educational_level?.name === selectedLevelEdit.value
  })
})

function openEditModal(student: Student): void {
  if (!canEdit.value) {
    alert('No tienes permisos para editar expedientes de alumnos.')
    return
  }

  alertMessage.value = null
  selectedStudent.value = JSON.parse(JSON.stringify(student)) as Student

  if (selectedStudent.value) {
    const currentGroup = selectedStudent.value.groups

    if (currentGroup) {
      selectedStudent.value.group_id = currentGroup.id
      selectedLevelEdit.value = currentGroup.educational_level?.name || ''
    } else {
      selectedStudent.value.group_id = ''
      selectedLevelEdit.value = ''
    }

    if (!selectedStudent.value.tutor) {
      selectedStudent.value.tutor = { name: '', lastname: '', username: '', email: '' }
    }
    if (!selectedStudent.value.diplomas) {
      selectedStudent.value.diplomas = []
    }

    photoFile.value = null
    photoPreviewUrl.value = selectedStudent.value.photo_url || null
  }

  activeTab.value = 'basic'
  showEditModal.value = true
}

function closeEditModal(): void {
  selectedStudent.value = null
  selectedLevelEdit.value = ''
  showEditModal.value = false
  alertMessage.value = null
  removeSelectedPhoto('edit')
}

// ── Guardar y edición de datos de alumno ──────────────────────────────────────────────────
async function saveStudent(): Promise<void> {
  if (!validate()) return

  submitting.value  = true
  submitState.value = null

  try {
    const formData = new FormData()
    formData.append('name', form.name)
    formData.append('lastname', form.lastname)
    formData.append('birthday', form.birthday)
    formData.append('gender', form.gender)
    formData.append('group_id', String(Number(form.group_id)))

    if (form.school_id) {
      formData.append('school_id', String(form.school_id))
    }

    if (photoFile.value) {
      formData.append('photo', photoFile.value)
    }

    const { data, error } = await useApi('students')
        .post(formData)
        .json<{ status: boolean; message?: string; data?: { parent_username: string } }>()

    if (error.value || !data.value?.status) {
      throw new Error(data.value?.message || 'Fallo al procesar el alta')
    }

    submitState.value = 'success'
    submitMsg.value   = `Alumno registrado. Cuenta de tutor asignada: ${data.value?.data?.parent_username || ''}`

    removeSelectedPhoto('register')
    await fetchStudents()

    setTimeout(() => {
      Object.assign(form, emptyForm())
      selectedLevelRegister.value = ''
      showForm.value    = false
      submitState.value = null
    }, 2000)

  } catch (err: any) {
    submitState.value = 'error'
    submitMsg.value   = err.message
  } finally {
    submitting.value = false
  }
}

async function updateStudentProfile() {
  if (!selectedStudent.value) return
  if (!selectedStudent.value.name || !selectedStudent.value.lastname) {
    alert('El nombre y apellido son campos obligatorios.')
    return
  }

  savingProfile.value = true
  try {
    const formData = new FormData()

    formData.append('_method', 'PUT')
    formData.append('name', selectedStudent.value.name)
    formData.append('lastname', selectedStudent.value.lastname)
    formData.append('birthday', selectedStudent.value.birthday)
    formData.append('gender', selectedStudent.value.gender)
    formData.append('group_id', String(selectedStudent.value.group_id || ''))

    // Tutor
    formData.append('tutor[name]', selectedStudent.value.tutor?.name || '')
    formData.append('tutor[lastname]', selectedStudent.value.tutor?.lastname || '')
    formData.append('tutor[email]', selectedStudent.value.tutor?.email || '')
    formData.append('tutor[username]', selectedStudent.value.tutor.username || '')

    // Carga una nueva foto de perfil
    if (photoFile.value) {
      formData.append('photo', photoFile.value)
    }

    const { data, error } = await useApi(`students/${selectedStudent.value.id}`)
        .post(formData)
        .json<{ status: boolean; message?: string }>()

    if (error.value || !data.value?.status) {
      throw new Error(data.value?.message || 'Error al actualizar el expediente')
    }

    await fetchStudents()
    closeEditModal()
    alert('Expediente académico sincronizado con éxito.')
  } catch (err: any) {
    alert(`Error de sincronización: ${err.message}`)
  } finally {
    savingProfile.value = false
  }
}

// ── Acciones de Componente Diplomas ────────────────────────────────────
function openCreateDiplomaModal() {
  selectedDiplomaToEdit.value = null
  diplomaModalMode.value = 'create'
  showDiplomaModal.value = true
}

function openEditDiplomaModal(diploma: Diploma) {
  selectedDiplomaToEdit.value = diploma
  diplomaModalMode.value = 'edit'
  showDiplomaModal.value = true
}

function handleDiplomaSaved(savedDiploma: Diploma) {
  if (!selectedStudent.value) return
  if (!selectedStudent.value.diplomas) selectedStudent.value.diplomas = []

  const index = selectedStudent.value.diplomas.findIndex(d => String(d.id) === String(savedDiploma.id))
  if (index !== -1) {
    selectedStudent.value.diplomas[index] = savedDiploma
  } else {
    selectedStudent.value.diplomas.push(savedDiploma)
  }

  fetchStudents()
}

async function deleteDiploma(diplomaId: number | string, index: number) {
  if (!canDelete.value) {
    alert('No tienes permisos para eliminar registros.')
    return
  }

  if (!confirm('¿Estás seguro de eliminar este diploma permanentemente?')) return

  if (String(diplomaId).startsWith('temp_')) {
    selectedStudent.value?.diplomas.splice(index, 1)
    return
  }

  try {
    const { data, error } = await useApi(`student-diplomas/${diplomaId}`).delete().json<{ status: boolean }>()
    if (error.value || !data.value?.status) throw new Error('No se pudo eliminar el diploma')

    selectedStudent.value?.diplomas.splice(index, 1)
    await fetchStudents()
  } catch (err: any) {
    alert(`Error: ${err.message}`)
  }
}


async function fetchCatalogs(): Promise<void> {
  try {
    const [resSchools, resGroups, resPeriods, resYears, resGrading] = await Promise.all([
      useApi('schools').get().json<{ status: boolean; data?: School[] }>(), // Endpoint de planteles
      useApi('groups').get().json<{ status: boolean; data?: Group[] }>(),
      useApi('academic-periods').get().json<{ status: boolean; data?: AcademicPeriod[] }>(),
      useApi('school-years').get().json<{ status: boolean; data?: SchoolYear[] }>(),
      useApi('grading-periods').get().json<{ status: boolean; data?: GradingPeriod[] }>()
    ])

    if (resSchools.data.value?.status) schoolsCatalog.value = resSchools.data.value.data ?? []
    if (resGroups.data.value?.status) groupsCatalog.value = resGroups.data.value.data ?? []
    if (resPeriods.data.value?.status) academicPeriods.value = resPeriods.data.value.data ?? []
    if (resYears.data.value?.status) schoolYears.value = resYears.data.value.data ?? []
    if (resGrading.data.value?.status) gradingPeriods.value = resGrading.data.value.data ?? []
  } catch (err) {
    console.error('Error al cargar catálogos:', err)
  }
}

async function fetchStudents(): Promise<void> {
  loadingList.value = true
  try {
    const { data } = await useApi('students').get().json<{ status: boolean; data?: Student[] }>()
    if (data.value?.status) {
      students.value = data.value.data ?? []
    }
  } catch {  } finally {
    loadingList.value = false
  }
}

onMounted(() => {
  fetchStudents()
  fetchCatalogs()
})

// ── Filtros Avanzados ─────────────────────────────────────────────────────
const showFilterPopover = ref<boolean>(false)
const filters = reactive({
  group_id: '',
  educational_level: '',
  gender: ''
})

const educationalLevelsCatalog = computed(() => {
  const names = groupsCatalog.value.map(g => g.educational_level?.name).filter((name): name is string => !!name)
  return [...new Set(names)]
})

function clearFilters() {
  filters.group_id = ''
  filters.educational_level = ''
  filters.gender = ''
}

const hasActiveFilters = computed(() => {
  return !!(filters.group_id || filters.educational_level || filters.gender)
})

const uniqueGroupsCatalog = computed(() => {
  const map = new Map<string, { label: string; key: string }>()

  groupsCatalog.value.forEach(group => {
    const gradeName = group.grade?.name || ''
    const section = group.section || ''
    const label = `${gradeName} ${section}`.trim() || group.full_group

    if (label && !map.has(label)) {
      map.set(label, { label, key: label })
    }
  })

  return Array.from(map.values())
})

const filteredStudents = computed<Student[]>(() => {
  return students.value.filter(s => {
    if (searchQuery.value) {
      const q = searchQuery.value.toLowerCase()
      const matchesSearch = `${s.name} ${s.lastname}`.toLowerCase().includes(q)
      if (!matchesSearch) return false
    }

    if (filters.group_id) {
      const studentGroup = s.groups
      const gradeName = studentGroup?.grade?.name || ''
      const section = studentGroup?.section || ''
      const studentGroupLabel = `${gradeName} ${section}`.trim() || studentGroup?.full_group || ''

      if (studentGroupLabel !== filters.group_id) return false
    }

    if (filters.educational_level) {
      const studentLevelName = s.groups
        ? (s.groups?.educational_level?.name || '')
        : '';
      if (studentLevelName !== filters.educational_level) return false
    }

    if (filters.gender) {
      if (s.gender !== filters.gender) return false
    }

    return true
  })
})

// ── Catálogo de grupos filtrado dinámicamente para el formulario ──
const filteredGroupsCatalogForRegister = computed(() => {
  if (!selectedLevelRegister.value) return []
  return groupsCatalog.value.filter(group => {
    return group.educational_level?.name === selectedLevelRegister.value
  })
})

const genders = [
  { value: 'male', label: 'Masculino' },
  { value: 'female', label: 'Femenino' },
  { value: 'other', label: 'Otro' }
]

// ── Control de Permisos de Docente ─────────────────────────────────────────
const authStore = useAuthStore()

const currentModulePermission = computed(() => {
  const permissions = authStore.session?.user?.permissions
  if (!Array.isArray(permissions)) return null
  return permissions.find(p => p.module_name === 'students')
})

const canCreate = computed(() => {
  const role = authStore.session?.user?.role?.name || authStore.session?.user?.role
  if (role === 'Administrador' || role === 'admin') return true
  return currentModulePermission.value?.can_add ?? false
})

const canEdit = computed(() => {
  const role = authStore.session?.user?.role?.name || authStore.session?.user?.role
  if (role === 'Administrador' || role === 'admin') return true
  return currentModulePermission.value?.can_edit ?? false
})

const canDelete = computed(() => {
  const role = authStore.session?.user?.role?.name || authStore.session?.user?.role
  if (role === 'Administrador' || role === 'admin') return true
  return currentModulePermission.value?.can_delete ?? false
})

</script>

<template>
  <div class="students-page">
    <div class="page-header">
      <div class="page-header__left">
        <p class="page-eyebrow">Alumnado</p>
        <h1 class="page-title">Registro de alumnos</h1>
      </div>
      <button v-if="canCreate" class="btn-blue" @click="openRegisterModal" :disabled="showForm">
        <UserPlus :size="16" />
        Registrar alumno
      </button>
    </div>

    <!-- Modal de registro-->
    <Transition name="fade">
      <section v-if="showForm" class="modal-overlay" @click.self="closeCreateModal">
        <div class="modal-card" style="max-width: 620px;">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">Nuevo expediente académico</h2>
            </div>
            <button class="icon-close" type="button" @click="closeCreateModal">
              <X :size="18" />
            </button>
          </div>

          <form @submit.prevent="saveStudent">
            <div class="modal-body">
              <div v-if="alertMessage" :class="['form-alert', `form-alert--${alertMessage.type}`]">
                <CheckCircle2 v-if="alertMessage.type === 'success'" :size="16" />
                <AlertCircle v-else :size="16" />
                <span>{{ alertMessage.text }}</span>
              </div>

              <!--Separador - Datos personales-->
              <div class="field" style="grid-column: span 4">
                <span class="form-section__legend">Datos personales y fotografía</span>
              </div>

              <div class="form-grid">
                <div class="photo-upload-box">
                  <label class="field-label text-center">Fotografía</label>
                  <div class="photo-preview-wrapper" @click="triggerPhotoInput('register')">
                    <img v-if="photoPreviewUrl" :src="photoPreviewUrl" class="avatar-preview-img" alt="Vista previa" />
                    <div v-else class="avatar-placeholder">
                      <User :size="24" class="placeholder-icon" />
                      <span>Subir foto</span>
                    </div>
                  </div>
                  <input
                      type="file"
                      ref="photoInputRegister"
                      style="display: none"
                      accept="image/*"
                      @change="handlePhotoChange($event, 'register')"
                  />
                  <button
                      v-if="photoPreviewUrl"
                      type="button"
                      class="btn-remove-photo"
                      @click="removeSelectedPhoto('register')"
                  >
                    Remover foto
                  </button>
                </div>

                <div class="inputs-side-grid-full">
                  <div class="field">
                    <label class="field-label" for="name">Nombre(s) <span class="req">*</span></label>
                    <input id="name" v-model="form.name" type="text"
                           class="field-input" :class="{ 'field-input--error': errors.name }"
                           placeholder="Ej. María Elena" autocomplete="given-name" />
                    <p v-if="errors.name" class="field-err">{{ errors.name }}</p>
                  </div>

                  <div class="field">
                    <label class="field-label" for="lastname">Apellidos <span class="req">*</span></label>
                    <input id="lastname" v-model="form.lastname" type="text"
                           class="field-input" :class="{ 'field-input--error': errors.lastname }"
                           placeholder="Ej. García Soto" autocomplete="family-name" />
                    <p v-if="errors.lastname" class="field-err">{{ errors.lastname }}</p>
                  </div>
                </div>

                <div class="field">
                  <label class="field-label" for="birthday">Fecha de nacimiento <span class="req">*</span></label>
                  <input id="birthday" v-model="form.birthday" type="date"
                         class="field-input" :class="{ 'field-input--error': errors.birthday }" />
                  <p v-if="errors.birthday" class="field-err">{{ errors.birthday }}</p>
                </div>

                <div class="field">
                  <label class="field-label" for="gender">Género <span class="req">*</span></label>
                  <select id="gender" v-model="form.gender"
                          class="field-input" :class="{ 'field-input--error': errors.gender }">
                    <option value="" disabled>Seleccionar…</option>
                    <option v-for="g in genders" :key="g.value" :value="g.value">{{ g.label }}</option>
                  </select>
                  <p v-if="errors.gender" class="field-err">{{ errors.gender }}</p>
                </div>

              </div>

              <!-- seperador - asignación de grupo-->
              <div class="field" style="margin-top: 1.5rem; grid-column: span 4">
                <span class="form-section__legend">Asignación de Grupo</span>
              </div>

              <div class="form-grid">
                <div v-if="schoolsCatalog.length > 0" class="field field--full" style="margin-bottom: 0.5rem">
                  <label class="field-label" for="school_id">Plantel / Escuela <span class="req">*</span></label>
                  <select
                      id="school_id"
                      v-model="form.school_id"
                      class="field-input"
                      :class="{ 'field-input--error': errors.school_id }"
                      @change="selectedLevelRegister = ''; form.group_id = ''"
                  >
                    <option value="" disabled>Selecciona un plantel…</option>
                    <option v-for="school in schoolsCatalog" :key="school.id" :value="school.id">
                      {{ school.name }}
                    </option>
                  </select>
                  <p v-if="errors.school_id" class="field-err">{{ errors.school_id }}</p>
                </div>

                <div class="field field--full" style="margin-bottom: 0.5rem">
                  <label class="field-label" for="register_level">Nivel Educativo <span class="req">*</span></label>
                  <select
                      id="register_level"
                      v-model="selectedLevelRegister"
                      @change="form.group_id = ''"
                      class="field-input"
                      :class="{ 'field-input--error': errors.educational_level }"
                  >
                    <option value="">Selecciona un nivel…</option>
                    <option v-for="level in educationalLevelsCatalog" :key="level" :value="level">
                      {{ level }}
                    </option>
                  </select>
                  <p v-if="errors.educational_level" class="field-err">{{ errors.educational_level}}</p>
                </div>

                <div class="field field--full" style="margin-bottom: 0.5rem">
                  <label class="field-label" for="group_id">Grupo Escolar <span class="req">*</span></label>
                  <select id="group_id" v-model="form.group_id" class="field-input" :class="{ 'field-input--error': errors.group_id }" :disabled="!selectedLevelRegister">
                    <option value="" disabled>
                      {{ selectedLevelRegister ? 'Selecciona un grupo…' : 'Primero selecciona un nivel educativo…' }}
                    </option>
                    <option v-for="group in filteredGroupsCatalogForRegister" :key="group.id" :value="group.id">
                       {{ group.full_group }}
                    </option>
                  </select>
                  <p v-if="errors.group_id" class="field-err">{{ errors.group_id }}</p>
                </div>
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-outline" @click="closeCreateModal" :disabled="submitting">
                Cancelar
              </button>
              <button type="submit" class="btn-filter btn-filter--active" :disabled="submitting">
                <Loader v-if="submitting" :size="15" class="spin" />
                <span v-else>Inscribir Alumno</span>
              </button>
            </div>

          </form>
        </div>
      </section>
    </Transition>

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
                aria-label="Buscar alumnos"
            />
          </div>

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
                    <button
                        type="button"
                        class="btn-clear-filters"
                        @click="clearFilters"
                        v-if="hasActiveFilters"
                    >
                      Limpiar
                    </button>
                  </div>

                  <button
                      type="button"
                      class="icon-close btn-ghost filter-close-btn"
                      @click="showFilterPopover = false"
                      aria-label="Cerrar filtros"
                  >
                    <X :size="16" />
                  </button>
                </div>

                <div class="filter-dropdown-body">
                  <div class="field">
                    <label class="field-label" for="filter_level">Nivel Educativo</label>
                    <select id="filter_level" v-model="filters.educational_level" class="field-input">
                      <option value="">Todos los niveles</option>
                      <option v-for="level in educationalLevelsCatalog" :key="level" :value="level">
                        {{ level }}
                      </option>
                    </select>
                  </div>

                  <div class="field">
                    <label class="field-label" for="filter_group">Grupo Escolar</label>
                    <select id="filter_group" v-model="filters.group_id" class="field-input">
                      <option value="">Todos los grupos</option>
                      <option v-for="group in uniqueGroupsCatalog" :key="group.key" :value="group.key">
                        {{ group.label }}
                      </option>
                    </select>
                  </div>

                  <div class="field">
                    <label class="field-label" for="filter_gender">Género</label>
                    <select id="filter_gender" v-model="filters.gender" class="field-input">
                      <option value="">Todos</option>
                      <option v-for="g in genders" :key="g.value" :value="g.value">{{ g.label }}</option>
                    </select>
                  </div>
                </div>
              </div>
            </Transition>
          </div>
        </div>

        <span class="list-count">
          {{ filteredStudents.length }} alumno{{ filteredStudents.length !== 1 ? 's' : '' }}
        </span>
      </div>

      <div v-if="loadingList" class="list-state">
        <Loader :size="22" class="spin" />
        <span>Consultando información de los estudiantes…</span>
      </div>

      <div v-else-if="filteredStudents.length === 0" class="list-state">
        <p v-if="searchQuery">Sin resultados para "<strong>{{ searchQuery }}</strong>"</p>
        <p v-else>Aún no hay alumnos registrados en el sistema escolar.</p>
      </div>

      <div v-else class="table-wrap">
        <table class="students-table">
          <thead>
          <tr>
            <th>Alumno</th>
            <th>Fecha Nac.</th>
            <th>Género</th>
            <th>Promedio</th>
            <th>Grupo Actual</th>
            <th class="td-action-header"><span class="sr-only">Acciones</span></th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="s in filteredStudents" :key="s.id" class="table-row">
            <td class="td-name">
              <img v-if="s.photo_url" :src="s.photo_url" class="student-table-avatar" alt="Avatar" />
              <span v-else class="student-avatar">{{ s.name.charAt(0) }}{{ s.lastname.charAt(0) }}</span>
              {{ s.lastname }} {{ s.name }}
            </td>
            <td>{{ s.birthday }}</td>
            <td>{{ s.gender === 'male' ? 'Masculino' : s.gender === 'female' ? 'Femenino' : 'Otro' }}</td>
            <td>
                <span class="badge" :class="Number(s.grade_average) >= 8 ? 'badge-success' : 'badge-primary'">
                  {{ s.grade_average || 'N/A' }}
                </span>
            </td>
            <td class="td-group-info">
              <div v-if="s.groups" class="group-meta">
                <span class="group-text">{{ s.groups?.full_group }}</span>
                <span class="level-subtext">{{ s.groups?.educational_level?.name ?? 'Nivel general' }}</span>
              </div>
              <span v-else class="badge-null">Sin Grupo</span>
            </td>
            <td class="td-action">
              <div class="actions-wrapper">
                <button v-if="canEdit" class="row-action btn-ghost" type="button" title="Editar" @click="openEditModal(s)">
                  <Pencil :size="15" />
                </button>
                <button class="row-action btn-ghost" type="button" title="Ver Perfil" @click="openProfileModal(s)">
                  <ChevronRight :size="18" />
                </button>
              </div>
            </td>
          </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Profile modal-->
    <Transition name="fade">
      <div v-if="showProfileModal" class="modal-overlay" @click.self="closeProfileModal">
        <div class="modal-card glass-card">
          <div class="modal-header">
            <div class="modal-student-identity">
              <img v-if="selectedStudent?.photo_url" :src="selectedStudent.photo_url" class="modal-big-avatar-img" alt="Foto Alumno" />
              <div v-else class="big-avatar">{{ selectedStudent?.name?.charAt(0) }}{{ selectedStudent?.lastname?.charAt(0) }}</div>

              <div>
                <h2 class="modal-title">{{ selectedStudent?.name }} {{ selectedStudent?.lastname }}</h2>
                <p class="modal-subtitle"> Expediente Digital</p>
              </div>
            </div>
            <button class="icon-close btn-ghost" type="button" @click="closeProfileModal">
              <X :size="18" />
            </button>
          </div>

          <nav class="modal-tabs">
            <button type="button" class="tab-link" :class="{ 'tab-link--active': activeTab === 'basic' }" @click="activeTab = 'basic'">
              <User :size="14" /> Datos Básicos
            </button>
            <button type="button" class="tab-link" :class="{ 'tab-link--active': activeTab === 'tutor' }" @click="activeTab = 'tutor'">
              <Users :size="14" /> Familiares / Tutores
            </button>
            <button type="button" class="tab-link" :class="{ 'tab-link--active': activeTab === 'diplomas' }" @click="activeTab = 'diplomas'">
              <Award :size="14" /> Diplomas e Historial
            </button>
          </nav>

          <div class="modal-body" v-if="selectedStudent">
            <!-- PESTAÑA 1: DATOS BÁSICOS -->
            <div v-if="activeTab === 'basic'" class="tab-content-pane">
              <div class="form-grid">
                <div class="field">
                  <label class="field-label">Nombre(s)</label>
                  <input type="text" :value="selectedStudent.name" class="field-input" readonly />
                </div>
                <div class="field">
                  <label class="field-label">Apellidos</label>
                  <input type="text" :value="selectedStudent.lastname" class="field-input" readonly />
                </div>
                <div class="field">
                  <label class="field-label">Fecha Nacimiento</label>
                  <input type="date" :value="selectedStudent.birthday" class="field-input" readonly />
                </div>
                <div class="field">
                  <label class="field-label">Género</label>
                  <input type="text" :value="selectedStudent.gender === 'male' ? 'Masculino' : selectedStudent.gender === 'female' ? 'Femenino' : 'Otro'" class="field-input" readonly />
                </div>
                <div class="field field--full">
                  <label class="field-label">Grupo y Nivel Académico</label>
                  <input
                      type="text"
                      :value="selectedStudent.groups
                  ? `${selectedStudent.groups?.full_group} - ${selectedStudent.groups?.educational_level.name ?? 'General'}`
                  : 'Sin grupo asignado'"
                      class="field-input"
                      readonly
                  />
                </div>
              </div>
            </div>

            <!-- PESTAÑA 2: FAMILIARES Y TUTORES -->
            <div v-if="activeTab === 'tutor'" class="tab-content-pane">
              <p class="section-notice">
                Credenciales de acceso asignadas automáticamente al tutor legal durante el proceso de registro del alumno.
              </p><br>
              <div class="form-grid">
                <div class="field">
                  <label class="field-label">Nombre del Tutor</label>
                  <input type="text" :value="selectedStudent.tutor?.name || 'No registrado'" class="field-input" readonly />
                </div>
                <div class="field">
                  <label class="field-label">Apellidos del Tutor</label>
                  <input type="text" :value="selectedStudent.tutor?.lastname || 'No registrado'" class="field-input" readonly />
                </div>
                <div class="field">
                  <label class="field-label">Usuario (Acceso App)</label>
                  <input type="text" :value="selectedStudent.tutor?.username || selectedStudent.parent_username || 'Sin cuenta registrada'" class="field-input field-input--mono" readonly />
                </div>
                <div class="field">
                  <label class="field-label">Correo electrónico</label>
                  <input type="email" :value="selectedStudent.tutor?.email || 'Sin correo registrado'" class="field-input" readonly />
                </div>
              </div>
            </div>

            <!-- PESTAÑA 3: DIPLOMAS -->
            <div v-if="activeTab === 'diplomas'" class="tab-content-pane">
              <div class="diplomas-list-box">
                <div v-if="!selectedStudent.diplomas || selectedStudent.diplomas.length === 0" class="empty-list-notice">
                  Este alumno no cuenta con reconocimientos o diplomas registrados en el ciclo escolar actual.
                </div>
                <ul v-else class="diplomas-list">
                  <li v-for="(diploma, index) in selectedStudent.diplomas" :key="diploma.id || index" class="diploma-item">
                    <div class="diploma-item__left">
                      <Award :size="18" class="award-icon" />
                      <div>
                        <p class="diploma-title">{{ diploma.title }}</p>
                        <p class="diploma-date">Expedido el: {{ diploma.issued_at }}</p>
                      </div>
                    </div>
                    <a
                        v-if="diploma.file_path || diploma.url"
                        :href="diploma.file_path || diploma.url"
                        target="_blank"
                        download
                        class="btn-download-item"
                        title="Descargar Diploma"
                    >
                      <Download :size="16" />
                    </a>
                    <button v-else type="button" class="btn-download-item" disabled title="Archivo no disponible">
                      <Download :size="16" style="opacity: 0.4;" />
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-outline" @click="closeProfileModal">
              Cerrar Expediente
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Edit modal-->
    <Transition name="fade">
      <div v-if="showEditModal" class="modal-overlay" @click.self="closeEditModal">
        <div class="modal-card glass-card">

          <div class="modal-header">
            <div class="modal-student-identity">
              <div class="photo-preview-wrapper" @click="triggerPhotoInput('edit')">
                <img v-if="photoPreviewUrl || selectedStudent?.photo_url" :src="(photoPreviewUrl || selectedStudent?.photo_url)!" class="avatar-preview-img" alt="Foto Alumno" />
                <div v-else class="big-avatar">{{ selectedStudent?.name?.charAt(0) }}{{ selectedStudent?.lastname?.charAt(0) }}</div>

                <div class="photo-edit-overlay">
                  <Pencil :size="14" />
                </div>
              </div>
              <input
                  type="file"
                  ref="photoInputEdit"
                  style="display: none"
                  accept="image/*"
                  @change="handlePhotoChange($event, 'edit')"
              />
              <div>
                <h2 class="modal-title">Modificación de expediente</h2>
                <p class="modal-subtitle">Realiza modificación de datos referentes al estudiante. </p>
              </div>
            </div>
            <button class="icon-close btn-ghost" type="button" @click="closeEditModal">
              <X :size="18" />
            </button>
          </div>

          <nav class="modal-tabs">
            <button type="button" class="tab-link" :class="{ 'tab-link--active': activeTab === 'basic' }" @click="activeTab = 'basic'">
              <User :size="14" /> Datos Básicos
            </button>
            <button type="button" class="tab-link" :class="{ 'tab-link--active': activeTab === 'tutor' }" @click="activeTab = 'tutor'">
              <Users :size="14" /> Familiares / Tutores
            </button>
            <button type="button" class="tab-link" :class="{ 'tab-link--active': activeTab === 'diplomas' }" @click="activeTab = 'diplomas'">
              <Award :size="14" /> Diplomas e Historial
            </button>
          </nav>

          <div class="modal-body" v-if="selectedStudent">
            <div v-if="activeTab === 'basic'" class="tab-content-pane">
              <div class="form-grid animate-fade">
                <div class="field">
                  <label class="field-label">Nombre(s)</label>
                  <input type="text" v-model="selectedStudent.name" class="field-input" />
                </div>
                <div class="field">
                  <label class="field-label">Apellidos</label>
                  <input type="text" v-model="selectedStudent.lastname" class="field-input" />
                </div>
                <div class="field">
                  <label class="field-label">Fecha Nacimiento</label>
                  <input type="date" v-model="selectedStudent.birthday" class="field-input" />
                </div>
                <div class="field">
                  <label class="field-label">Género</label>
                  <select v-model="selectedStudent.gender" class="field-input">
                    <option v-for="g in genders" :key="g.value" :value="g.value">{{ g.label }}</option>
                  </select>
                </div>
                <div class="field">
                  <label class="field-label">Nivel Educativo</label>
                  <select
                      v-model="selectedLevelEdit"
                      @change="selectedStudent.group_id = ''"
                      class="field-input"
                  >
                    <option value="">Selecciona un nivel…</option>
                    <option v-for="level in educationalLevelsCatalog" :key="level" :value="level">
                      {{ level }}
                    </option>
                  </select>
                </div>

                <div class="field">
                  <label class="field-label">Grupo Escolar</label>
                  <select
                      v-model="selectedStudent.group_id"
                      class="field-input"
                      :disabled="!selectedLevelEdit"
                  >
                    <option value="" disabled>
                      {{ selectedLevelEdit ? 'Selecciona un grupo…' : 'Primero selecciona un nivel…' }}
                    </option>
                    <option v-for="g in filteredGroupsCatalogForEdit" :key="g.id" :value="g.id">
                      {{ g.full_group }}
                    </option>
                  </select>
                </div>
              </div>
            </div>

            <div v-if="activeTab === 'tutor'" class="tab-content-pane">
              <p class="section-notice">
                Cualquier cambio guardado en esta sección actualizará el registro correspondiente en la tabla "users" vinculada.
              </p>
              <div class="form-grid animate-fade">
                <div class="field">
                  <label class="field-label">Nombre del Tutor</label>
                  <input type="text" v-model="selectedStudent.tutor.name" class="field-input" />
                </div>
                <div class="field">
                  <label class="field-label">Apellidos del Tutor</label>
                  <input type="text" v-model="selectedStudent.tutor.lastname" class="field-input" />
                </div>
                <div class="field">
                  <label class="field-label">Usuario (Acceso)</label>
                  <input type="text" :value="selectedStudent.tutor.username || selectedStudent.parent_username" class="field-input field-input--mono" />
                </div>
                <div class="field">
                  <label class="field-label">Correo electrónico</label>
                  <input type="email" v-model="selectedStudent.tutor.email" class="field-input" placeholder="correo@ejemplo.com" />
                </div>
              </div>
            </div>

            <div v-if="activeTab === 'diplomas'" class="tab-content-pane">
              <div class="diploma-actions-bar">
                <p class="section-notice">Diplomas emitidos e impresos para este estudiante en el periodo activo.</p>
                <button type="button" class="btn btn-primary btn-sm" @click="openCreateDiplomaModal">
                  <Plus :size="14" /> Emitir Nuevo Diploma
                </button>
              </div>

              <div v-if="!selectedStudent.diplomas || selectedStudent.diplomas.length === 0" class="empty-list-notice">
                El alumno no cuenta con reconocimientos emitidos.
              </div>

              <ul v-else class="diplomas-list">
                <li v-for="(diploma, index) in selectedStudent.diplomas" :key="diploma.id || index" class="diploma-item">
                  <div class="diploma-item__left">
                    <Award :size="18" class="award-icon" />
                    <div>
                      <p class="diploma-title">{{ diploma.title }}</p>
                      <p class="diploma-date">Expedido el: {{ diploma.issued_at || diploma.created_at }}</p>
                    </div>
                  </div>

                  <div class="diploma-item__actions">
                    <button type="button" class="btn-ghost icon-btn" title="Editar o Visualizar PDF" @click="openEditDiplomaModal(diploma)">
                      <Pencil :size="15" />
                    </button>
                    <button type="button" class="btn-ghost icon-btn btn-danger" title="Eliminar" @click="deleteDiploma(diploma.id, index)">
                      <Trash2 :size="15" />
                    </button>
                  </div>
                </li>
              </ul>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-outline" @click="closeEditModal" :disabled="savingProfile">
              Cancelar
            </button>
            <button type="button" class="btn btn-primary" @click="updateStudentProfile" :disabled="savingProfile">
              <Loader v-if="savingProfile" :size="15" class="spin" />
              <Save v-else :size="15" />
              Guardar cambios
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- MODAL REUTILIZABLE DE GENERACIÓN Y EDICIÓN DE DIPLOMAS -->
    <DiplomaPreviewModal
        :show="showDiplomaModal"
        :mode="diplomaModalMode"
        :student="selectedStudent"
        :diploma-to-edit="selectedDiplomaToEdit"
        :academic-periods="academicPeriods"
        :school-years="schoolYears"
        :grading-periods="gradingPeriods"
        @close="showDiplomaModal = false"
        @saved="handleDiplomaSaved"
    />
  </div>
</template>

<style scoped>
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

.btn-filter {
  height: 42px;
  position: relative;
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
}

.btn-filter--active {
  border-color: #4A6FA5;
  background-color: #EEF2F8;
  color: #0C1E3D;
}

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

  background: linear-gradient(
      135deg,
      #2563EB 0%,
      #1D4ED8 40%,
      #1E40AF 70%,
      #0F172A 100%
  );
  background-size: 200% 200%;
  box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);
  transition: transform 0.2s ease, box-shadow 0.2s ease, background-position 0.3s ease;
}

.btn-blue:hover {
  transform: translateY(-1px);
  background-position: right center;
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.48);
}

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
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.15);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-header {
  padding: 1.5rem;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.modal-title {
  margin: 0;
  font-size: 1.3rem;
  font-weight: 700;
  color: #0c1e3d;
}

.modal-subtitle {
  margin: 2px 0 0;
  font-size: 12px;
  color: #64748b;
}

.modal-body {
  padding: 1.5rem;
  max-height: 420px;
  overflow-y: auto;
}

.modal-footer {
  padding: 1rem 1.5rem;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  background: #f8fafc;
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

.personal-section-container {
  display: flex;
  gap: 2.5rem;
  align-items: flex-start;
  width: 100%;
  margin-top: 1rem;
}

.photo-upload-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 200px;
  margin: 0 2rem;
}

.photo-preview-wrapper {
  position: relative;
  width: 125px;
  height: 125px;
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

.btn-remove-photo:hover {
  opacity: 0.8;
}

.inputs-side-grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.25rem 1.5rem;
}

.inputs-side-grid-full {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(1, minmax(0, 1fr));
  gap: 1.25rem 1.5rem;
}

.field-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-main);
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

.field-input::placeholder {
  color: #A8BDD8;
}

select.field-input {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%234A6FA5' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  padding-right: 32px;
  cursor: pointer;
}

.req {
  color: #C9A84C; /* Dorado de campos obligatorios */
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

.photo-edit-overlay {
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
  font-size: 12.5rem;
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
  margin-top: 1.5rem;
}

.list-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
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
.group-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.group-text {
  font-weight: 600;
  color: var(--text-main);
}
.level-subtext {
  font-size: 11px;
  color: var(--text-muted);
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

.diplomas-list-box {
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  background: var(--neutral-100, #f8fafc);
  min-height: 120px;
}
.empty-list-notice {
  padding: 2rem;
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
}
.diplomas-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.diploma-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid var(--border-default);
  transition: background 0.15s;
}
.diploma-item:last-child {
  border-bottom: none;
}
.diploma-item:hover {
  background: #fff;
}
.diploma-item__left {
  display: flex;
  align-items: center;
  gap: 12px;
}
.award-icon {
  color: #d97706;
}
.diploma-title {
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-main);
}
.diploma-date {
  margin: 1px 0 0;
  font-size: 11px;
  color: var(--text-muted);
}

.modal-footer {
  padding: 1rem 1.5rem;
  border-top: 1px solid var(--border-default);
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  background: var(--neutral-100, #f8fafc);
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

/* DIPLOMAS */
.diploma-actions-bar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; }
.diplomas-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 10px; }
.diploma-item {
  display: flex; justify-content: space-between; align-items: center;
  padding: 10px 14px; background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 6px;
}
.diploma-item__left { display: flex; align-items: center; gap: 12px; }
.award-icon { color: #f59e0b; }
.diploma-title { font-weight: 600; font-size: 0.9rem; margin: 0; }
.diploma-date { font-size: 0.75rem; color: #94a3b8; margin: 0; }
.diploma-item__actions { display: flex; gap: 6px; }
.btn-danger { color: #ef4444; }
.btn-sm { padding: 6px 12px; font-size: 0.8rem; }
.empty-list-notice { text-align: center; padding: 20px; color: #94a3b8; font-size: 0.85rem; }
</style>