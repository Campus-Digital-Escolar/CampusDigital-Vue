<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useApi } from '@/composables/useApi'
import {
  UserPlus, ShieldAlert, Loader, Search, X, Check,
  AlertCircle, UserCheck, Pencil, Upload, Trash2
} from 'lucide-vue-next'
import { Teacher, Role, School } from "@/types/types"

const currentUserId = ref<number>(1)

// ─── ESTADOS REÁCTIVOS DE LA UI ───────────────────────────────────────────
const loading = ref<boolean>(false)
const submitting = ref<boolean>(false)
const searchQuery = ref<string>('')
const submitState = ref<'success' | 'error' | null>(null)
const submitMsg = ref<string>('')

// Catálogos e Historiales
const teachersList = ref<Teacher[]>([])
const rolesList = ref<Role[]>([])
const schoolsList = ref<School[]>([])

// Control del Modal de Registro/Edición de Usuario
const isModalOpen = ref<boolean>(false)
const selectedTeacher = ref<Teacher | null>(null)
const isEditing = ref<boolean>(false)
const isAdminCreation = ref<boolean>(false)

// ─── MANEJO DE FIRMA DIGITAL ─────────────────────────────────────────────
const signatureFileInput = ref<HTMLInputElement | null>(null)
const signatureFile = ref<File | null>(null)
const signaturePreview = ref<string | null>(null)

// Formulario reactivo mapeado según UserRequest de Laravel
const form = reactive({
  role_id: '',
  school_id: '',
  name: '',
  lastname: '',
  username: '',
  email: '',
  password: '',
  password_confirmation: '',
  active: true,
  signature_enabled: false
})

// Errores de Validación del Backend
const errors = ref<Record<string, string>>({})

// ─── CONFIGURACIÓN DE MATRIZ DE PERMISOS ──────────────────────────────────
const modulesList = [
  { key: 'students', name: 'Alumnado' },
  { key: 'parents', name: 'Padres de familia' },
  { key: 'sports', name: 'Deportes' },
  { key: 'honor-roll', name: 'Cuadro de Honor' },
  { key: 'upcoming_events', name: 'Próximos Eventos' },
  { key: 'posts', name: 'Publicaciones' },
  { key: 'official_comunications', name: 'Comunicados Oficiales' },
  { key: 'galleries', name: 'Galería' },
  { key: 'school_calendar', name: 'Calendario escolar' },
  { key: 'internal_comunications', name: 'Comunicados Internos' }
]

const permissionsForm = reactive<Record<string, { is_visible: boolean, can_add: boolean, can_edit: boolean, can_delete: boolean }>>({})

function resetPermissions() {
  modulesList.forEach(m => {
    permissionsForm[m.key] = { is_visible: false, can_add: false, can_edit: false, can_delete: false }
  })
}
resetPermissions()

// ─── MÉTODOS PARA FIRMA DIGITAL ───────────────────────────────────────────
function handleSignatureChange(event: Event) {
  const target = event.target as HTMLInputElement
  if (target.files && target.files[0]) {
    const file = target.files[0]
    signatureFile.value = file
    signaturePreview.value = URL.createObjectURL(file)
  }
}

function removeSignature() {
  signatureFile.value = null
  signaturePreview.value = null
  if (signatureFileInput.value) {
    signatureFileInput.value.value = ''
  }
}

// ─── COMPUTED PROPERTIES ─────────────────────────────────────────────────
const filteredTeachers = computed(() => {
  if (!searchQuery.value.trim()) return teachersList.value
  const query = searchQuery.value.toLowerCase()
  return teachersList.value.filter(t =>
      t.name.toLowerCase().includes(query) ||
      t.lastname.toLowerCase().includes(query) ||
      (t.profession && t.profession.toLowerCase().includes(query))
  )
})

const allowedRoles = computed(() => {
  return rolesList.value.filter(role => {
    const roleName = role.name.toLowerCase()
    return roleName.includes('administrador') || roleName.includes('docente')
  })
})

const isRoleAdmin = computed(() => {
  if (!form.role_id) return false
  const selectedRole = rolesList.value.find(r => r.id.toString() === form.role_id.toString())
  return selectedRole ? selectedRole.name.toLowerCase().includes('administrador') : false
})

// ─── MÉTODOS DE CONSULTA DE LA API ───────────────────────────────────────
async function initData() {
  loading.value = true
  try {
    const [resTeachers, resRoles, resSchools] = await Promise.all([
      useApi('teachers').get().json(),
      useApi('roles').get().json(),
      useApi('schools').get().json()
    ])

    if (resTeachers.data.value?.status) teachersList.value = resTeachers.data.value.data
    if (resRoles.data.value?.status) rolesList.value = resRoles.data.value.data
    if (resSchools.data.value?.status) schoolsList.value = resSchools.data.value.data

    if (schoolsList.value.length > 0) {
      form.school_id = schoolsList.value[0].id.toString()
    }
  } catch (e) {
    showFeedback('error', 'Fallo al sincronizar el catálogo de docentes.')
  } finally {
    loading.value = false
  }
}

// ─── GESTIÓN DE ACCESO / CONTROL DEL MODAL ──────────────────────────────
function openUserAssignment(teacher: Teacher | null) {
  errors.value = {}
  form.password = ''
  form.password_confirmation = ''
  removeSignature()
  resetPermissions()

  if (teacher === null) {
    isAdminCreation.value = true
    isEditing.value = false
    selectedTeacher.value = null

    form.name = ''
    form.lastname = ''
    form.username = ''
    form.email = ''
    form.active = true
    form.signature_enabled = false

    const adminRole = rolesList.value.find(r => r.name.toLowerCase().includes('administrador'))
    form.role_id = adminRole ? adminRole.id.toString() : ''
  } else {
    isAdminCreation.value = false
    selectedTeacher.value = teacher

    if (teacher.user) {
      isEditing.value = true
      form.name = teacher.user.name || teacher.name
      form.lastname = teacher.user.lastname || teacher.lastname
      form.username = teacher.user.username || ''
      form.email = teacher.user.email || ''

      const rawRole = teacher.user.role
      const roleId = typeof rawRole === 'object' && rawRole !== null ? (rawRole as any).id : rawRole
      form.role_id = roleId !== undefined && roleId !== null ? roleId.toString() : ''

      const rawSchool = teacher.user.school
      const schoolId = typeof rawSchool === 'object' && rawSchool !== null ? (rawSchool as any).id : rawSchool
      form.school_id = schoolId !== undefined && schoolId !== null ? schoolId.toString() : form.school_id

      form.active = !!teacher.user.active
      form.signature_enabled = !!(teacher.user as any).signature_enabled

      if ((teacher.user as any).signature_url) {
        signaturePreview.value = (teacher.user as any).signature_url
      }

      if (teacher.user.permissions && Array.isArray(teacher.user.permissions)) {
        teacher.user.permissions.forEach((p: any) => {
          const moduleKey = p.module_name ? p.module_name.trim() : ''

          if (permissionsForm[moduleKey]) {
            permissionsForm[moduleKey] = {
              is_visible: !!p.is_visible,
              can_add: !!p.can_add,
              can_edit: !!p.can_edit,
              can_delete: !!p.can_delete
            }
          }
        })
      }
    } else {
      isEditing.value = false
      form.name = teacher.name
      form.lastname = teacher.lastname
      form.username = ''
      form.email = ''
      form.active = true
      form.signature_enabled = false

      const defaultRole = rolesList.value.find(r => r.name.toLowerCase() === 'docente')
      form.role_id = defaultRole ? defaultRole.id.toString() : ''
    }
  }

  isModalOpen.value = true
}

function closeModal() {
  isModalOpen.value = false
  selectedTeacher.value = null
  removeSignature()
}

async function saveTeacherUser() {
  submitting.value = true
  errors.value = {}
  submitState.value = null

  const endpoint = isEditing.value ? `users/${selectedTeacher.value?.user?.id}` : 'users'

  const formData = new FormData()

  if (isEditing.value) {
    formData.append('_method', 'PUT')
  }

  formData.append('role_id', form.role_id)
  formData.append('school_id', form.school_id)
  formData.append('name', form.name)
  formData.append('lastname', form.lastname)
  formData.append('username', form.username)
  if (form.email) formData.append('email', form.email)
  formData.append('active', form.active ? '1' : '0')
  formData.append('signature_enabled', form.signature_enabled ? '1' : '0')

  if (form.password) {
    formData.append('password', form.password)
    formData.append('password_confirmation', form.password_confirmation)
  }

  if (!isEditing.value && !isAdminCreation.value && selectedTeacher.value?.id) {
    formData.append('teacher_id', selectedTeacher.value.id.toString())
  }

  if (signatureFile.value) {
    formData.append('signature_path', signatureFile.value)
  }

  if (!isRoleAdmin.value) {
    Object.keys(permissionsForm).forEach(moduleKey => {
      const perm = permissionsForm[moduleKey]
      formData.append(`permissions[${moduleKey}][is_visible]`, perm.is_visible ? '1' : '0')
      formData.append(`permissions[${moduleKey}][can_add]`, perm.can_add ? '1' : '0')
      formData.append(`permissions[${moduleKey}][can_edit]`, perm.can_edit ? '1' : '0')
      formData.append(`permissions[${moduleKey}][can_delete]`, perm.can_delete ? '1' : '0')
    })
  }

  try {
    const { data, response } = await useApi(endpoint).post(formData).json()

    if (response.value?.ok && data.value?.status) {
      showFeedback('success', isEditing.value ? 'Credenciales de acceso actualizadas.' : 'Usuario de acceso creado y asignado con éxito.')
      await initData()
      closeModal()
    } else if (data.value?.errors) {
      errors.value = data.value.errors
      showFeedback('error', 'Corrige los errores de validación del formulario.')
    }
  } catch (e: any) {
    showFeedback('error', 'Ocurrió un error crítico al procesar la solicitud.')
  } finally {
    submitting.value = false
  }
}

function showFeedback(state: 'success' | 'error', message: string) {
  submitState.value = state
  submitMsg.value = message
  if (state === 'success') {
    setTimeout(() => { submitState.value = null }, 4000)
  }
}

onMounted(() => {
  initData()
})
</script>

<template>
  <div class="students-page">

    <div class="page-header">
      <div>
        <p class="page-eyebrow">Directiva & Seguridad</p>
        <h1 class="page-title">Usuarios Colegio</h1>
      </div>
    </div>

    <Transition name="fade">
      <div v-if="submitState" class="form-alert" :class="submitState === 'success' ? 'form-alert--success' : 'form-alert--error'" role="alert">
        <component :is="submitState === 'success' ? Check : AlertCircle" :size="15" />
        {{ submitMsg }}
      </div>
    </Transition>

    <section class="list-section">
      <div class="list-toolbar">
        <div class="search-wrap">
          <Search :size="16" class="search-icon" />
          <input
              v-model="searchQuery"
              type="text"
              placeholder="Buscar docente por nombre o carrera..."
              class="field-input search-input"
          />
          <button v-if="searchQuery" @click="searchQuery = ''" style="position:absolute; right:10px; top:50%; transform:translateY(-50%); border:none; background:none; cursor:pointer; color:var(--text-muted)">
            <X :size="14" />
          </button>
        </div>
        <span class="list-count" v-if="filteredTeachers.length">
          {{ filteredTeachers.length }} personal registrados en catálogo
        </span>
      </div>

      <div v-if="loading" class="list-state">
        <Loader :size="20" class="spin" />
        <span>Sincronizando perfiles del personal...</span>
      </div>

      <div v-else-if="!filteredTeachers.length" class="list-state">
        <ShieldAlert :size="20" />
        <span>No se encontraron perfiles docentes dados de alta en este plantel.</span>
      </div>

      <div v-else class="table-wrap">
        <table class="students-table">
          <thead>
          <tr>
            <th>Personal</th>
            <th>Especialidad / Profesión</th>
            <th>Estado de Cuenta</th>
            <th class="td-action-header">Acceso</th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="teacher in filteredTeachers" :key="teacher.id" class="table-row">
            <td>
              <div class="td-name">
                <div class="student-avatar">
                  <img v-if="teacher.photo_url" :src="teacher.photo_url" :alt="teacher.name" class="student-table-avatar" />
                  <span v-else>{{ teacher.name.charAt(0) }}{{ teacher.lastname.charAt(0) }}</span>
                </div>
                <div class="group-meta">
                  <span class="group-text">{{ teacher.name }} {{ teacher.lastname }}</span>
                </div>
              </div>
            </td>
            <td>
                <span class="level-subtext" style="font-size:13px; font-weight:500;">
                  {{ teacher.profession || 'No especificada' }}
                </span>
            </td>
            <td>
                <span v-if="teacher.user && teacher.user.active" class="diploma-file-status">
                  <UserCheck :size="14" style="display:inline; margin-right:4px; vertical-align:middle;" />
                  Cuenta Activa ({{ teacher.user.username }})
                </span>
              <span v-else-if="teacher.user && !teacher.user.active" class="field-err" style="font-size:11px; font-weight:500;">
                  Cuenta Desactivada
                </span>
              <span v-else class="badge-null" style="font-size:12px; font-style:italic;">
                  Sin credenciales asignadas
                </span>
            </td>
            <td class="td-action">
              <div class="actions-wrapper">
                <template v-if="teacher.user">
                  <button
                      class="row-action"
                      title="Modificar credenciales / permisos"
                      @click="openUserAssignment(teacher)"
                  >
                    <Pencil :size="15" />
                  </button>
                </template>

                <button
                    v-else
                    class="row-action"
                    title="Crear/Asignar usuario de sistema"
                    @click="openUserAssignment(teacher)"
                >
                  <UserPlus :size="16" />
                </button>
              </div>
            </td>
          </tr>
          </tbody>
        </table>
      </div>
    </section>

    <Transition name="fade">
      <div v-if="isModalOpen" class="modal-overlay" @click.self="closeModal">
        <div class="modal-card">

          <div class="modal-header">
            <div class="modal-student-identity">
              <div class="big-avatar">
                <img v-if="selectedTeacher?.photo_url" :src="selectedTeacher.photo_url" class="modal-big-avatar-img" alt="teacher_photo" />
                <span v-else>{{ isAdminCreation ? 'A' : (selectedTeacher?.name.charAt(0) ?? '') + (selectedTeacher?.lastname.charAt(0) ?? '') }}</span>
              </div>
              <div>
                <h2 class="modal-title">
                  {{ isAdminCreation ? 'Registrar Administrador Global' : (isEditing ? 'Modificar Acceso Docente' : 'Habilitar Acceso Docente') }}
                </h2>
                <p class="modal-subtitle">
                  {{ isAdminCreation ? 'Creará credenciales independientes con permisos globales de gestión.' : (isEditing ? 'Actualiza los parámetros o la clave de ingreso al sistema.' : 'Asignarás un rol y credenciales al sistema para el perfil seleccionado.') }}
                </p>
              </div>
            </div>
            <button class="icon-close" @click="closeModal">
              <X :size="18" />
            </button>
          </div>

          <form @submit.prevent="saveTeacherUser">
            <div class="modal-body">
              <p class="section-notice" style="margin-bottom: 1.5rem">
                {{ isAdminCreation ? 'Ingrese la información personal del nuevo miembro administrativo.' : 'Los campos de identidad corresponden a su expediente de contratación vigente.' }}
              </p>

              <div class="form-grid">
                <div class="field" style="grid-column: span 2;">
                  <label class="field-label">Nombre(s) <span class="req">*</span></label>
                  <input v-model="form.name" type="text" class="field-input" required />
                </div>

                <div class="field" style="grid-column: span 2;">
                  <label class="field-label">Apellidos <span class="req">*</span></label>
                  <input v-model="form.lastname" type="text" class="field-input" required />
                </div>

                <!-- SEPARADOR DE CREDENCIALES -->
                <div class="field" style="margin-top: 1.5rem; grid-column: span 4">
                  <span class="form-section__legend">Credenciales de Autenticación</span>
                </div>

                <div class="field field--full">
                  <label class="field-label">Nombre de Usuario <span class="req">*</span></label>
                  <input
                      v-model="form.username"
                      type="text"
                      class="field-input field-input--mono"
                      :class="{'field-input--error': errors.username}"
                      placeholder="ej: jgarcia"
                      required
                  />
                  <p v-if="errors.username" class="field-err">{{ errors.username[0] }}</p>
                </div>

                <div class="field field--full">
                  <label class="field-label">Correo Electrónico</label>
                  <input
                      v-model="form.email"
                      type="email"
                      class="field-input"
                      :class="{'field-input--error': errors.email}"
                      placeholder="docente@colegio.edu.mx"
                  />
                  <p v-if="errors.email" class="field-err">{{ errors.email[0] }}</p>
                </div>

                <div class="field">
                  <label class="field-label">Rol de Sistema <span class="req">*</span></label>
                  <select v-model="form.role_id" class="field-input" required>
                    <option value="" disabled>Seleccionar...</option>
                    <option v-for="role in allowedRoles" :key="role.id" :value="role.id.toString()">
                      {{ role.name }}
                    </option>
                  </select>
                </div>

                <div v-if="[1, 2].includes(currentUserId)" class="field">
                  <label class="field-label">Plantel Escolar <span class="req">*</span></label>
                  <select v-model="form.school_id" class="field-input" required>
                    <option value="" disabled>Seleccionar...</option>
                    <option v-for="school in schoolsList" :key="school.id" :value="school.id.toString()">
                      {{ school.name }}
                    </option>
                  </select>
                </div>

                <div class="field" style="grid-column: span 2;">
                  <label class="field-label">
                    Contraseña de Ingreso
                    <span v-if="!isEditing" class="req">*</span>
                    <span v-else style="font-size:11px; color:var(--text-muted); font-weight:normal;"> (Dejar en blanco para no cambiar)</span>
                  </label>
                  <input
                      v-model="form.password"
                      type="password"
                      class="field-input"
                      :class="{'field-input--error': errors.password}"
                      placeholder="Mínimo 8 caracteres"
                      :required="!isEditing"
                  />
                  <p v-if="errors.password" class="field-err">{{ errors.password[0] }}</p>
                </div>

                <div class="field" style="grid-column: span 2;">
                  <label class="field-label">Confirmación de Contraseña <span v-if="!isEditing" class="req">*</span></label>
                  <input
                      v-model="form.password_confirmation"
                      type="password"
                      class="field-input"
                      :class="{'field-input--error': errors.password}"
                      placeholder="Mínimo 8 caracteres"
                      :required="!isEditing && !!form.password"
                  />
                </div>

                <div class="field" style="grid-column: span 4; margin-top: 2rem;">
                  <span class="form-section__legend">Firma Digital & Documentos Oficiales</span>

                  <div class="signature-container">
                    <div class="signature-upload-box">
                      <input
                          ref="signatureFileInput"
                          type="file"
                          accept="image/png, image/jpeg, image/jpg, image/webp, image/svg+xml"
                          style="display: none;"
                          @change="handleSignatureChange"
                      />

                      <div v-if="signaturePreview" class="signature-preview-card">
                        <img :src="signaturePreview" alt="Firma del usuario" class="signature-img" />
                        <button type="button" class="btn-remove-sig" @click="removeSignature" title="Eliminar firma">
                          <Trash2 :size="14" />
                        </button>
                      </div>

                      <div v-else class="signature-dropzone" @click="signatureFileInput?.click()">
                        <Upload :size="20" class="upload-icon" />
                        <span class="upload-text">Subir firma (PNG, JPG, SVG, WebP)</span>
                        <span class="upload-hint">Máximo 2MB - Fondo transparente recomendado</span>
                      </div>
                    </div>

                    <div class="signature-status-box">
                      <div class="status-toggle-wrapper" @click="form.signature_enabled = !form.signature_enabled">
                        <div class="status-toggle-info">
                          <span class="toggle-title">Habilitar firma en documentos</span>
                          <span class="toggle-description" style="cursor:pointer; margin:0; user-select:none;">
                            {{ form.signature_enabled ? 'La firma aparecerá automáticamente en reportes e impresiones.' : 'La firma permanecerá oculta en todos los módulos.' }}
                          </span>
                        </div>

                        <div class="custom-switch" :class="{ 'switch--active': form.signature_enabled }">
                          <span class="switch-handle"></span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- TABLA DE PERMISOS SOLO VISIBLE PARA ROL DOCENTE -->
                <div v-if="!isRoleAdmin" class="field" style="grid-column: span 4; margin-top: 2rem;">
                  <span class="form-section__legend">Permisos y Accesos a Módulos</span>
                  <p style="margin-bottom:12px; font-size:11.5px; color:var(--text-muted); line-height:1.4;">
                    Especifique el grado de autorización operativa del docente sobre las secciones dinámicas del plantel.
                  </p>

                  <div class="permissions-table-wrap">
                    <table class="permissions-table">
                      <thead>
                      <tr>
                        <th>Módulo Regulado</th>
                        <th class="text-center">Ver</th>
                        <th class="text-center">Agregar</th>
                        <th class="text-center">Editar</th>
                        <th class="text-center">Eliminar</th>
                      </tr>
                      </thead>
                      <tbody>
                      <tr v-for="mod in modulesList" :key="mod.key">
                        <td class="module-name-td">{{ mod.name }}</td>
                        <td class="text-center">
                          <input type="checkbox" v-model="permissionsForm[mod.key].is_visible" class="check-perm" />
                        </td>
                        <td class="text-center">
                          <input type="checkbox" v-model="permissionsForm[mod.key].can_add" class="check-perm" />
                        </td>
                        <td class="text-center">
                          <input type="checkbox" v-model="permissionsForm[mod.key].can_edit" class="check-perm" />
                        </td>
                        <td class="text-center">
                          <input type="checkbox" v-model="permissionsForm[mod.key].can_delete" class="check-perm" />
                        </td>
                      </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <div class="field" style="grid-column: span 4; margin-top: 15px;">
                  <div class="status-toggle-wrapper" @click="form.active = !form.active">
                    <div class="status-toggle-info">
                      <span class="toggle-title">Estado de la cuenta de acceso</span>
                      <span class="toggle-description" style="cursor:pointer; margin:0; user-select:none;">
                        {{ form.active ? 'El usuario tiene permitido el ingreso a ClassSmart.' : 'El acceso del usuario está suspendido temporalmente.' }}
                      </span>
                    </div>

                    <div class="custom-switch" :class="{ 'switch--active': form.active }">
                      <span class="switch-handle"></span>
                    </div>
                  </div>
                </div>

              </div>


            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-outline" @click="closeModal" :disabled="submitting">
                Cancelar
              </button>
              <button type="submit" class="btn btn-primary" style="background: var(--navy-300, #244d8a); color:#fff; padding:0 16px; border-radius: var(--radius-md); height:38px; font-size:13px; font-weight:600; display:inline-flex; align-items:center; gap:8px; border:none; cursor:pointer;" :disabled="submitting">
                <Loader v-if="submitting" :size="14" class="spin" />
                <Check v-else :size="14" />
                {{ isEditing ? 'Guardar Cambios' : (isAdminCreation ? 'Registrar Administrador' : 'Vincular Cuenta Académica') }}
              </button>
            </div>
          </form>

        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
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

.diploma-uploader-card {
  border: 1px dashed var(--border-default);
  padding: 1.25rem;
  border-radius: var(--radius-md);
  background: var(--neutral-50, #fcfcfc);
}

.diploma-file-row {
  display: flex;
  gap: 1rem;
  margin-top: 10px;
  flex-wrap: wrap;
}

.diploma-file-status {
  margin: 1px 0 0;
  font-size: 11px;
  color: var(--success);
  font-weight: 500;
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

.btn-add-admin {
  background: #0f172a !important;
  color: #fff;
  padding: 0 16px;
  border-radius: var(--radius-md);
  height: 38px;
  font-size: 13px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: none;
  cursor: pointer;
  transition: background 0.2s;
}
.btn-add-admin:hover {
  background: #1e293b !important;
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
  grid-column: 1 / -1 !important;
  width: 100%;
}
.field-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-main);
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
  flex: 1;
  min-width: 200px;
  max-width: 360px;
}
.search-icon {
  position: absolute;
  left: 11px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted);
  pointer-events: none;
}
.search-input {
  padding-left: 34px;
  height: 38px;
  font-size: 13px;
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

.modal-footer {
  padding: 1rem 1.5rem;
  border-top: 1px solid var(--border-default);
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  background: var(--neutral-100, #f8fafc);
}

/* ── ESTILOS DEL SWITCH / TOGGLE COMPONENTE ── */
.status-toggle-wrapper {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  background: var(--neutral-50, #f8fafc);
  border: 1px solid var(--border-default, #e2e8f0);
  border-radius: var(--radius-md, 8px);
  cursor: pointer;
  user-select: none;
  transition: background 0.2s, border-color 0.2s;
}
.status-toggle-wrapper:hover {
  background: var(--neutral-100, #f1f5f9);
  border-color: var(--border-strong, #cbd5e1);
}
.status-toggle-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.toggle-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-main, #0f172a);
}
.toggle-description {
  font-size: 11.5px;
  color: var(--text-muted, #64748b);
}
.simple-switch-container {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  padding: 4px 0;
}
.custom-switch {
  position: relative;
  width: 48px;
  height: 26px;
  background-color: #cbd5e1;
  border-radius: 9999px;
  transition: background-color 0.25s ease;
  flex-shrink: 0;
}
.custom-switch.switch--active {
  background-color: var(--success, #10b981);
}
.switch-handle {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 20px;
  height: 20px;
  background-color: #ffffff;
  border-radius: 50%;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
  transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}
.custom-switch.switch--active .switch-handle {
  transform: translateX(22px);
}

/* ── ESTILOS DE LA TABLA MATRIZ DE PERMISOS ── */
.permissions-table-wrap {
  width: 100%;
  border: 1px solid var(--border-default, #e2e8f0);
  border-radius: var(--radius-md, 8px);
  background: #fafafa;
  overflow-x: auto;
}
.permissions-table {
  width: 100%;
  table-layout: auto;
  font-size: 12.5px;
}
.permissions-table th {
  background: #f1f5f9;
  padding: 10px 12px;
  font-weight: 600;
  color: var(--text-main);
  border-bottom: 1px solid var(--border-default);
}
.permissions-table td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--border-default);
  color: #334155;
}
.permissions-table tr:last-child td {
  border-bottom: none;
}
.module-name-td {
  font-weight: 500;
}
.text-center {
  text-align: center;
}
.check-perm {
  width: 16px;
  height: 16px;
  cursor: pointer;
  accent-color: var(--navy-300, #244d8a);
}

.signature-container {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  width: 100%;
  margin-top: 0.5rem;
}

.signature-upload-box,
.signature-status-box {
  width: 100%;
}

@media (min-width: 640px) {
  .signature-container {
    grid-template-columns: 220px 1fr;
  }
}

.signature-dropzone {
  border: 2px dashed var(--border-default);
  border-radius: var(--radius-md);
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  background: var(--neutral-100);
  transition: border-color .18s, background .18s;
  text-align: center;
  width: 100%;
  min-height: 120px;
}

.signature-dropzone:hover {
  border-color: var(--navy-300);
  background: var(--neutral-50);
}

.upload-icon {
  color: var(--text-muted);
}

.upload-text {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-main);
}

.upload-hint {
  font-size: 10px;
  color: var(--text-muted);
}

.signature-preview-card {
  position: relative;
  width: 100%;
  height: 130px;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px;
}.signature-img {
   max-width: 100%;
   max-height: 100%;
   object-fit: contain;
 }

.btn-remove-sig {
  position: absolute;
  top: 8px;
  right: 8px;
  background: var(--error-soft);
  color: var(--error);
  border: none;
  border-radius: 50%;
  width: 26px;
  height: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background .15s;
}

.btn-remove-sig:hover {
  background: var(--error);
  color: #fff;
}

.status-toggle-wrapper {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 1rem;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  background: var(--neutral-50);
  cursor: pointer;
}

.signature-status-box {
  display: flex;
  align-items: center;
}
</style>