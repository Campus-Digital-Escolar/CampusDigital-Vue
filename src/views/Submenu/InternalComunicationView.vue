<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useApi } from '@/composables/useApi'
import InternalCommunicationCard from "@/components/InternalCommunicationCard.vue";
import { useAuthStore } from '@/stores/authStore'
import {
  Search, Loader, Calendar, Megaphone, FileText,
  Plus, X, AlertCircle, CheckCircle2, Edit, FileEdit
} from 'lucide-vue-next'
import type {InternalComunication, PostTagCatalog, School, Student, UserAccount} from '@/types/types'

// Usuario Autenticado
const authStore = useAuthStore()
const currentUser = ref<any>(null)

// ── Categorías y Filtros ───────────────────────────────────────────────────
type CategoryTab = 'all' | 'meeting'  | 'general_announcement'
type ScopeTab =  'all_communications' | 'my_communications'

const activeCategory = ref<CategoryTab>('all')
const activeScope = ref<ScopeTab>('all_communications')

const searchQuery = ref<string>('')
const communications = ref<InternalComunication[]>([])
const loading = ref<boolean>(false)

const selectedTeacherId = ref<number | string>('')
const schoolsList = ref<School[]>([])

// Estado del Modal y Formularios
const showModal = ref<boolean>(false)
const isEditing = ref<boolean>(false)
const editingId = ref<number | string | null>(null)

const submitting = ref<boolean>(false)
const availableTeachers = ref<UserAccount[]>([])
const alertMessage = ref<{ type: 'success' | 'error'; text: string } | null>(null)

const currentModulePermission = computed(() => {
  const permissions = authStore.session?.user?.permissions || currentUser.value?.permissions
  if (!Array.isArray(permissions)) return null
  return permissions.find(p => p.module_name === 'internal_comunications')
})

// Valida si puede crear registros
const canCreate = computed(() => {
  const role = authStore.session?.user?.role?.name || currentUser.value?.role?.name
  if (role === 'Administrador' || role === 'admin') return true
  return currentModulePermission.value?.can_add ?? false
})

// Valida si puede editar registros
const canEdit = computed(() => {
  const role = authStore.session?.user?.role?.name || currentUser.value?.role?.name
  if (role === 'Administrador' || role === 'admin') return true
  return currentModulePermission.value?.can_edit ?? false
})

// Valida si puede eliminar registros
const canDelete = computed(() => {
  const role = authStore.session?.user?.role?.name || currentUser.value?.role?.name
  if (role === 'Administrador' || role === 'admin') return true
  return currentModulePermission.value?.can_delete ?? false
})

// Formulario reactivo
const form = ref({
  category: 'meeting' as 'meeting' | 'general_announcement',
  title: '',
  description: '',
  event_date: '' as string,
  location: '',
  send_reminder: false,
  status: '' as string,
  user_ids: [] as number[],
  school_id: null as number | null
})

// ── Carga de Datos ─────────────────────────────────────────────────────────
async function fetchSchool() {
  const { data: schoolsData } = await useApi('schools').get().json<{ data: School[] }>()
  if (schoolsData.value?.data) {
    schoolsList.value = schoolsData.value.data
  }
}

async function fetchCommunications(): Promise<void> {
  loading.value = true
  try {
    const { data } = await useApi('internal-communications').get().json()
    if (data.value?.data) {
      communications.value = data.value.data
    }
  } catch (error) {
    console.error('Error al cargar comunicados:', error)
  } finally {
    loading.value = false
  }
}

async function fetchTeachers(): Promise<void> {
  try {
    const { data } = await useApi('users/staff').get().json()
    const staffData = data.value?.data ?? data.value
    availableTeachers.value = Array.isArray(staffData) ? staffData : []
  } catch (error) {
    console.error('Error al cargar la lista de docentes:', error)
    availableTeachers.value = []
  }
}

async function fetchCurrentUser() {
  const { data } = await useApi('me').get().json<{ data: any }>()
  if (data.value?.data) {
    currentUser.value = data.value.data
  }
}

// ── Filtrado Combinado ───────────────────────────────────────────────────
const filteredCommunications = computed(() => {
  return communications.value.filter(item => {
    let matchesScope = false

    if (activeScope.value === 'all_communications') {
      matchesScope = item.status !== 'draft' && item.status !== 'deleted'
    } else if (activeScope.value === 'my_communications') {
      const creatorId = typeof item.created_by === 'object' ? item.created_by?.id : item.created_by
      matchesScope = creatorId === currentUser.value?.id
    }

    const matchesCategory = activeCategory.value === 'all' || item.category === activeCategory.value

    const query = searchQuery.value.toLowerCase().trim()
    const matchesSearch = !query ||
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        (item.location && item.location.toLowerCase().includes(query))

    return matchesScope && matchesCategory && matchesSearch
  })
})

// ── Acciones de Formulario y Modal ─────────────────────────────────────────
function openCreateModal(category: 'meeting' | 'general_announcement' = 'meeting'): void {
  if (!canCreate) {
    alertMessage.value = { type: 'error', text: 'No tienes permisos para crear comunicados.' }
    return
  }

  alertMessage.value = null
  isEditing.value = false
  editingId.value = null
  form.value = {
    category,
    title: '',
    description: '',
    event_date: '',
    location: '',
    send_reminder: false,
    status: category === 'meeting' ? 'scheduled' : 'published',
    user_ids: [],
    school_id: currentUser.value?.school_id || '',
  }
  showModal.value = true
}

function openEditModal(item: InternalComunication): void {
  if (!canEdit) {
    alertMessage.value = { type: 'error', text: 'No tienes permisos para editar comunicados.' }
    return
  }

  alertMessage.value = null
  isEditing.value = true
  editingId.value = item.id

  let linkedUserIds: number[] = []
  if (Array.isArray(item.recipients)) {
    linkedUserIds = item.recipients.map((u: any) => typeof u === 'object' ? u.id : u)
  }

  let formattedDate = ''
  if (item.event_date) {
    const d = new Date(item.event_date)
    if (!isNaN(d.getTime())) {
      formattedDate = d.toISOString().slice(0, 16)
    }
  }

  form.value = {
    category: (item.category as 'meeting' | 'general_announcement') || 'meeting',
    title: item.title || '',
    description: item.description || '',
    event_date: formattedDate,
    location: item.location || '',
    send_reminder: item.send_reminder || false,
    status: item.status,
    user_ids: linkedUserIds,
    school_id: item.school_id || currentUser.value?.school_id || '',
  }

  showModal.value = true
}

function closeModal(): void {
  showModal.value = false
  alertMessage.value = null
  isEditing.value = false
  editingId.value = null
}

async function handleSubmit(): Promise<void> {
  if (!form.value.title.trim() || !form.value.description.trim()) {
    alertMessage.value = { type: 'error', text: 'Por favor, completa los campos requeridos.' }
    return
  }

  submitting.value = true
  alertMessage.value = null

  const defaultStatus = form.value.category === 'meeting' ? 'scheduled' : 'published'

  const payload = {
    title: form.value.title,
    description: form.value.description,
    category: form.value.category,
    event_date: form.value.event_date || null,
    location: form.value.location || null,
    send_reminder: form.value.send_reminder,
    status: isEditing.value ? form.value.status : defaultStatus,
    user_ids: form.value.user_ids,
    school_id: form.value.school_id ?? currentUser.value?.school?.id ?? currentUser.value?.school_id ?? null
  }

  try {
    let response
    if (isEditing.value && editingId.value) {
      const res = await useApi(`internal-communications/${editingId.value}`).put(payload).json()
      response = res.response
    } else {
      const res = await useApi('internal-communications').post(payload).json()
      response = res.response
    }

    if (response.value?.ok) {
      alertMessage.value = {
        type: 'success',
        text: isEditing.value ? 'Comunicado actualizado exitosamente.' : 'Comunicado publicado exitosamente.'
      }
      setTimeout(() => {
        closeModal()
        fetchCommunications()
      }, 1000)
    } else {
      alertMessage.value = { type: 'error', text: 'No se pudo guardar el comunicado.' }
    }
  } catch (error) {
    console.error('Error al enviar el comunicado:', error)
    alertMessage.value = { type: 'error', text: 'Ocurrió un error inesperado de conexión.' }
  } finally {
    submitting.value = false
  }
}

function addTeacher(): void {
  if (!selectedTeacherId.value) return

  const id = Number(selectedTeacherId.value)
  if (isNaN(id) || id === 0) return

  if (!form.value.user_ids.includes(id)) {
    form.value.user_ids.push(id)
  }

  selectedTeacherId.value = ''
}

function removeTeacher(userId: number): void {
  form.value.user_ids = form.value.user_ids.filter(id => Number(id) !== Number(userId))
}

const selectableTeachers = computed(() => {
  const currentUserId = currentUser.value?.id ? Number(currentUser.value.id) : null

  return availableTeachers.value.filter(user => {
    if (!user || !user.id) return false

    // Excluir al usuario actualmente autenticado
    if (currentUserId !== null && Number(user.id) === currentUserId) {
      return false
    }

    return true
  })
})

const selectedTeachersList = computed(() => {
  return availableTeachers.value.filter(user =>
      form.value.user_ids.includes(Number(user.id))
  )
})

function getTeacherFullName(user: UserAccount | null | undefined): string {
  if (!user) return ''
  const title = user.title ? `${user.title} ` : ''
  return `${title}${user.name} ${user.lastname}`.trim()
}

// --- Estados nuevos para el modal de notas ---
const showNotesModal = ref<boolean>(false)
const activeCommunicationForNotes = ref<InternalComunication | null>(null)
const userNotesContent = ref<string>('')
const notesSubmitting = ref<boolean>(false)
const notesAlertMessage = ref<{ type: 'success' | 'error'; text: string } | null>(null)

// --- Funciones para abrir/cerrar el modal de notas ---
function openNotesModal(item: InternalComunication) {
  activeCommunicationForNotes.value = item

  const currentUserId = currentUser.value?.id
  let currentNotes = ''

  if (item.recipients && Array.isArray(item.recipients)) {
    const recipientInfo = item.recipients.find((r: any) => (r.id ?? r) === currentUserId)
    if (recipientInfo && typeof recipientInfo === 'object' && 'pivot' in recipientInfo) {
      currentNotes = (recipientInfo as any).pivot?.notes || ''
    }
  }

  userNotesContent.value = currentNotes
  notesAlertMessage.value = null
  showNotesModal.value = true
}

function closeNotesModal() {
  showNotesModal.value = false
  activeCommunicationForNotes.value = null
  userNotesContent.value = ''
  notesAlertMessage.value = null
}

// --- Función para guardar las notas del usuario actual ---
async function handleSaveNotes() {
  if (!activeCommunicationForNotes.value) return

  notesSubmitting.value = true
  notesAlertMessage.value = null

  try {
    const communicationId = activeCommunicationForNotes.value.id
    const { response, error } = await useApi(`internal-communications/${communicationId}/notes`)
        .post({ notes: userNotesContent.value })
        .json()

    if (!error.value && response.value?.ok) {
      notesAlertMessage.value = { type: 'success', text: 'Notas guardadas correctamente.' }
      setTimeout(() => {
        closeNotesModal()
        fetchCommunications()
      }, 1000)
    } else {
      notesAlertMessage.value = { type: 'error', text: 'No se pudieron guardar las notas.' }
    }
  } catch (e) {
    console.error('Error al guardar notas', e)
    notesAlertMessage.value = { type: 'error', text: 'Ocurrió un error inesperado de conexión.' }
  } finally {
    notesSubmitting.value = false
  }
}

const canAccessNotes = (item: InternalComunication): boolean => {
  const currentUserId = currentUser.value?.id
  if (!currentUserId) return false

  const creatorId = typeof item.created_by === 'object' ? item.created_by?.id : item.created_by
  if (creatorId === currentUserId) return true

  if (item.recipients && Array.isArray(item.recipients)) {
    const isRecipient = item.recipients.some((r: any) => {
      const recipientId = typeof r === 'object' ? (r.id ?? r) : r
      return Number(recipientId) === Number(currentUserId)
    })
    if (isRecipient) return true
  }

  if (!item.recipients || (Array.isArray(item.recipients) && item.recipients.length === 0)) {
    return true
  }

  return false
}

onMounted(() => {
  fetchCommunications()
  fetchTeachers()
  fetchCurrentUser()
  fetchSchool()
})
</script>

<template>
  <div class="students-page">
    <header class="page-header">
      <div>
        <p class="page-eyebrow">Espacio Docente</p>
        <h1 class="page-title">Comunicados Internos</h1>
      </div>

      <div v-if="canCreate" class="toolbar-left-actions">
        <button type="button" class="btn-blue" @click="openCreateModal('general_announcement')">
          <Plus :size="16" />
          <span>Nuevo</span>
        </button>
      </div>
    </header>
    <div class="scope-tabs-container" style="display: flex; gap: 12px; margin-bottom: 1rem; border-bottom: 2px solid var(--border-default, #e2e8f0);">
      <button
          type="button"
          :class="['scope-tab-btn', { 'scope-tab-btn--active': activeScope === 'all_communications' }]"
          @click="activeScope = 'all_communications'"
      >
        Todos los Comunicados
      </button>

      <button
          type="button"
          :class="['scope-tab-btn', { 'scope-tab-btn--active': activeScope === 'my_communications' }]"
          @click="activeScope = 'my_communications'"
      >
        Mis Comunicados
      </button>
    </div>

    <div class="list-toolbar">
      <div class="toolbar-left-actions">
        <div class="search-wrap">
          <Search :size="15" class="search-icon" />
          <input
              v-model="searchQuery"
              type="search"
              placeholder="Buscar por título o lugar..."
              class="field-input search-input"
          />
        </div>
      </div>
    </div>

    <div class="modal-tabs modal-tabs--equidistant">
      <button
          type="button"
          :class="['tab-link', { 'tab-link--active': activeCategory === 'all' }]"
          @click="activeCategory = 'all'"
      >
        Todos
      </button>

      <button
          type="button"
          :class="['tab-link', { 'tab-link--active': activeCategory === 'meeting' }]"
          @click="activeCategory = 'meeting'"
      >
        <Calendar :size="14" />
        Reuniones
      </button>

      <button
          type="button"
          :class="['tab-link', { 'tab-link--active': activeCategory === 'general_announcement' }]"
          @click="activeCategory = 'general_announcement'"
      >
        <Megaphone :size="14" />
        Avisos Generales
      </button>
    </div>

    <div v-if="loading" class="list-state">
      <Loader :size="20" class="spin" />
      <span>Cargando comunicados...</span>
    </div>

    <div v-else-if="filteredCommunications.length === 0" class="list-state">
      <p>No se encontraron registros de comunicados para los criterios seleccionados.</p>
    </div>

    <div v-else class="cards-container-wrapper">
      <div class="cards-grid">
        <div v-for="item in filteredCommunications" :key="item.id" class="card-item-wrapper">
          <InternalCommunicationCard
              :communication="item"
              :show-status-badge="activeScope === 'my_communications' || item.category === 'meeting'"
          />

          <div class="card-actions-overlay" style="display: flex; justify-content: flex-end; gap: 8px; margin-top: -10px; padding-right: 12px; z-index: 2;">
            <button
                v-if="canAccessNotes(item)"
                type="button"
                class="btn-edit-card"
                title="Escribir mis notas u observaciones"
                @click="openNotesModal(item)"
            >
              <FileEdit :size="14" />
              <span>Mis Notas</span>
            </button>

            <div v-if="activeScope === 'my_communications'">
              <button
                  type="button"
                  class="btn-edit-card"
                  :disabled="item.status === 'deleted' || !canEdit"
                  :title="!canEdit ? 'No tienes permisos para editar' : 'Editar comunicado'"
                  @click="openEditModal(item)"
              >
                <Edit :size="14" />
                <span>Editar</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <Transition name="fade">
    <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-card" style="max-width: 600px;">
        <div class="modal-header">
          <div>
            <h3 class="modal-title">{{ isEditing ? 'Editar Comunicado' : 'Nuevo Comunicado Interno' }}</h3>
            <p class="modal-subtitle">Escribe los detalles de la publicación para el equipo.</p>
          </div>
          <button type="button" class="icon-close" @click="closeModal">
            <X :size="18" />
          </button>
        </div>

        <form @submit.prevent="handleSubmit">
          <div class="modal-body">
            <div v-if="alertMessage" :class="['form-alert', `form-alert--${alertMessage.type}`]">
              <CheckCircle2 v-if="alertMessage.type === 'success'" :size="16" />
              <AlertCircle v-else :size="16" />
              <span>{{ alertMessage.text }}</span>
            </div>

            <div class="form-grid" style="grid-template-columns: repeat(2, minmax(0, 1fr));">
              <div v-if="!currentUser?.school_id && !currentUser?.school?.id" class="field field--full">
                <label class="field-label">Escuela Destino <span class="req">*</span></label>
                <select v-model="form.school_id" class="field-input" required>
                  <option value="" disabled>Selecciona una escuela...</option>
                  <option v-for="school in schoolsList" :key="school.id" :value="school.id">
                    {{ school.name }}
                  </option>
                </select>
              </div>

              <div class="field">
                <label class="field-label">Tipo de comunicado <span class="req">*</span></label>
                <select
                    v-model="form.category"
                    class="field-input"
                    @change="!isEditing && (form.status = form.category === 'meeting' ? 'scheduled' : 'published')"
                >
                  <option value="general_announcement">Anuncio General</option>
                  <option value="meeting">Reunión</option>
                </select>
              </div>

              <div class="field">
                <label class="field-label">Título <span class="req">*</span></label>
                <input
                    v-model="form.title"
                    type="text"
                    class="field-input"
                    placeholder="Ej. Junta Académica"
                    required
                />
              </div>

              <div v-if="isEditing" class="field">
                <label class="field-label">Estatus <span class="req">*</span></label>
                <select v-model="form.status" class="field-input">
                  <option value="published">Publicado</option>
                  <option value="draft">Borrador</option>
                  <template v-if="form.category === 'meeting'">
                    <option value="scheduled">Programado</option>
                    <option value="rescheduled">Reprogramado</option>
                    <option value="cancelled">Cancelado</option>
                  </template>
                  <option value="deleted">Eliminado</option>
                </select>
              </div>

              <template v-if="form.category === 'meeting'">
                <div class="field">
                  <label class="field-label">Fecha y Hora</label>
                  <input v-model="form.event_date" type="datetime-local" class="field-input" />
                </div>

                <div class="field">
                  <label class="field-label">Lugar</label>
                  <input
                      v-model="form.location"
                      type="text"
                      class="field-input"
                      placeholder="Ej. Sala de Profesores"
                  />
                </div>
              </template>

              <div class="field field--full">
                <label class="field-label">Descripción / Explicación <span class="req">*</span></label>
                <textarea
                    v-model="form.description"
                    class="field-input"
                    style="height: 80px; padding: 10px;"
                    placeholder="Detalles sobre el anuncio o la reunión..."
                    required
                ></textarea>
              </div>

              <div class="field field--full">
                <label class="field-label">Docentes / Personal Involucrado</label>
                <div class="select-add-group">
                  <select v-model="selectedTeacherId" class="field-input select-flex">
                    <option value="" disabled>Seleccionar docente...</option>
                    <option
                        v-for="user in selectableTeachers"
                        :key="user.id"
                        :value="user.id"
                        :disabled="form.user_ids.includes(user.id)"
                    >
                      {{ getTeacherFullName(user) }}
                      {{ form.user_ids.includes(Number(user.id)) ? '(Ya agregado)' : '' }}
                    </option>
                  </select>

                  <button
                      type="button"
                      class="btn-add-teacher"
                      :disabled="!selectedTeacherId"
                      @click="addTeacher"
                  >
                    <Plus :size="16" />
                    <span>Agregar</span>
                  </button>
                </div>

                <!-- Tags de usuarios seleccionados -->
                <div v-if="selectedTeachersList.length > 0" class="selected-teachers-tags">
                  <div
                      v-for="user in selectedTeachersList"
                      :key="user.id"
                      class="teacher-tag"
                  >
                    <span class="teacher-tag-name">{{ getTeacherFullName(user) }}</span>
                    <button
                        type="button"
                        class="btn-remove-tag"
                        title="Quitar destinatario"
                        @click="removeTeacher(user.id)"
                    >
                      <X :size="13" />
                    </button>
                  </div>
                </div>

                <span v-else class="level-subtext" style="margin-top: 4px;">
                  Si no agregas docentes, la notificación se enviará a todos por defecto.
                </span>
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn-filter" @click="closeModal">Cancelar</button>
            <button type="submit" class="btn-filter btn-filter--active" :disabled="submitting">
              <Loader v-if="submitting" :size="14" class="spin" />
              <span v-else>{{ isEditing ? 'Guardar Cambios' : 'Guardar y Publicar' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </Transition>

  <!-- Modal de notas -->
  <Transition name="fade">
    <div v-if="showNotesModal" class="modal-overlay" @click.self="closeNotesModal">
      <div class="modal-card" style="max-width: 500px;">
        <div class="modal-header">
          <div>
            <h3 class="modal-title">Notas de la Reunión</h3>
            <p class="modal-subtitle">{{ activeCommunicationForNotes?.title }}</p>
          </div>
          <button type="button" class="icon-close" @click="closeNotesModal">
            <X :size="18" />
          </button>
        </div>

        <div class="modal-body">
          <div v-if="notesAlertMessage" :class="['form-alert', `form-alert--${notesAlertMessage.type}`]">
            <CheckCircle2 v-if="notesAlertMessage.type === 'success'" :size="16" />
            <AlertCircle v-else :size="16" />
            <span>{{ notesAlertMessage.text }}</span>
          </div>

          <div class="field field--full">
            <label class="field-label">Tus observaciones o acuerdos personales</label>
            <textarea
                v-model="userNotesContent"
                class="field-input"
                style="height: 120px; padding: 10px;"
                placeholder="Escribe tus notas sobre esta junta..."
            ></textarea>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-outline" @click="closeNotesModal">Cancelar</button>
          <button type="button" class="btn-filter btn-filter--active" :disabled="notesSubmitting" @click="handleSaveNotes">
            <Loader v-if="notesSubmitting" :size="14" class="spin" />
            <span v-else>Guardar Notas</span>
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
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

.cards-grid {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  width: 70%;
  margin: 0 auto;
}

.card-item-wrapper {
  position: relative;
  display: flex;
  flex-direction: column;
}

.card-edit-overlay {
  display: flex;
  justify-content: flex-end;
  margin-top: -10px;
  padding-right: 12px;
  z-index: 2;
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
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  transition: all 0.2s ease;
}

.btn-edit-card:hover:not(:disabled) {
  border-color: #2563EB;
  background-color: #2563EB;
  color: #FFFFFF;
}

.btn-edit-card:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  background-color: #F4F7FA;
  border-color: #E2E8F0;
  color: #94A3B8;
}

/* Rediseño de labels e inputs para coincidir con el diseño */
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

.field-input::placeholder {
  color: #A8BDD8;
}

.field-input:focus {
  border-color: #4A6FA5;
  background-color: #FFFFFF;
  outline: none;
}

.req {
  color: #C9A84C;
}

.students-page {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding-bottom: 2rem;
}

.scope-tab-btn {
  background: transparent;
  border: none;
  padding: 8px 16px;
  font-size: 14px;
  font-weight: 600;
  color: #64748B;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
  transition: all 0.2s ease;
}

.scope-tab-btn--active {
  color: #2563EB;
  border-bottom-color: #2563EB;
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

.spin {
  animation: spin .8s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

.level-subtext {
  font-size: 11px;
  color: var(--text-muted);
}

.selected-teachers-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.teacher-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #EEF2F8;
  color: #0C1E3D;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 12px;
  border: 1px solid #D8E2ED;
}

.btn-remove-tag {
  background: transparent;
  border: none;
  color: #EF4444;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
}

/* ── ESTILOS EXCLUSIVOS DEL MODAL ── */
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

.toolbar-left-actions {
  display: flex;
  gap: 12px;
  align-items: center;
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

.modal-tabs--equidistant {
  display: flex;
  width: 100%;
  padding: 4px;
  border-radius: var(--radius-md, 10px);
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(216, 226, 237, 0.7);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03);
}

.modal-tabs--equidistant .tab-link {
  flex: 1;
  justify-content: center;
  text-align: center;
  border-radius: 6px;
  padding: 10px 12px;
  margin: 0;
  transition: all 0.2s ease;
}

.modal-tabs--equidistant .tab-link--active {
  background: rgba(255, 255, 255, 0.9);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
}

.select-add-group {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
}

.select-flex {
  flex: 1;
}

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

.btn-add-teacher:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  border-color: #D8E2ED;
  background-color: #F4F7FA;
  color: #A8BDD8;
}
</style>