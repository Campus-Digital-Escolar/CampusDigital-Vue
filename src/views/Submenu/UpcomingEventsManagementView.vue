<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useApi } from '@/composables/useApi'
import EventCard from '@/components/EventCard.vue'
import type { EventItem, EducationalLevel, Group, School } from '@/types/types'
import {
  Search, Loader, Calendar, Plus, X, AlertCircle,
  CheckCircle2, Building2, Bus, Bell, Image as ImageIcon, Upload
} from 'lucide-vue-next'

// ── Variables del Usuario y Planteles ──────────────────────────────────
const currentUser = ref<any>(null)
const schools = ref<School[]>([])

// Determinar si es usuario global (sin school_id)
const isGlobalAdmin = computed(() => {
  return currentUser.value && !currentUser.value.school_id
})

// ── Estado Principal ──────────────────────────────────────────────────────
const events = ref<EventItem[]>([])
const educationalLevels = ref<EducationalLevel[]>([])
const groups = ref<Group[]>([])

const calendarIconFile = ref<File | null>(null)
const calendarIconPreview = ref<string | null>(null)

const loading = ref<boolean>(false)
const searchQuery = ref<string>('')
const activeLocationFilter = ref<'all' | 'inside' | 'outside'>('all')

// ── Estado del Modal y Formulario ──────────────────────────────────────────
const showModal = ref<boolean>(false)
const isEditing = ref<boolean>(false)
const editingId = ref<number | null>(null)
const submitting = ref<boolean>(false)
const alertMessage = ref<{ type: 'success' | 'error'; text: string } | null>(null)

const selectedFiles = ref<File[]>([])

const form = ref({
  school_id: '' as number | '',
  title: '',
  description: '',
  location_type: 'inside' as 'inside' | 'outside',
  educational_level_id: '' as number | '',
  group_id: 'all' as number | 'all',
  event_date: '',
  status: 'scheduled' as 'scheduled' | 'rescheduled' | 'cancelled' | 'completed',
  reminder_days_before: 1,
  gallery_id: null as number | null,

  // Campos adicionales para el Calendario Escolar
  sync_to_calendar: false,
  calendar_end_date: '',
  calendar_type: 'event' as 'holiday' | 'administrative' | 'vacation' | 'graduation' | 'event',
})

function handleIconSelect(event: Event): void {
  const target = event.target as HTMLInputElement
  if (target.files && target.files[0]) {
    const file = target.files[0]
    calendarIconFile.value = file
    calendarIconPreview.value = URL.createObjectURL(file)
  }
}

// ── Carga de Datos ─────────────────────────────────────────────────────────
async function fetchEvents(): Promise<void> {
  loading.value = true
  try {
    const { data } = await useApi('events').get().json()
    if (data.value?.data) {
      events.value = data.value.data
    }
  } catch (error) {
    console.error('Error al cargar eventos:', error)
  } finally {
    loading.value = false
  }
}

async function fetchCatalogs(): Promise<void> {
  try {
    const userRes = await useApi('me').get().json()
    currentUser.value = userRes.data.value?.data || userRes.data.value

    const [levelsRes, groupsRes, schoolsRes] = await Promise.all([
      useApi('educational-levels').get().json(),
      useApi('groups').get().json(),
      useApi('schools').get().json()
    ])

    const levelsData = levelsRes.data.value?.data || levelsRes.data.value
    const groupsData = groupsRes.data.value?.data || groupsRes.data.value

    if (Array.isArray(levelsData)) educationalLevels.value = levelsData
    if (Array.isArray(groupsData)) groups.value = groupsData

    if (schoolsRes) {
      const schoolsData = schoolsRes.data?.value?.data || schoolsRes.data?.value
      if (Array.isArray(schoolsData)) schools.value = schoolsData
    }

  } catch (error) {
    console.error('Error al cargar niveles y grupos:', error)
  }
}

// ── Lógica de Selección Reactiva de Grupos ────────────────────────────────
const filteredGroups = computed(() => {
  const selectedLevelId = Number(form.value.educational_level_id)
  if (!selectedLevelId || !Array.isArray(groups.value)) return []

  return groups.value.filter(g => {
    if (!g) return false
    const levelId = g.educational_level.id ?? g.educational_level?.id
    return Number(levelId) === selectedLevelId
  })
})

watch(() => form.value.educational_level_id, () => {
  form.value.group_id = 'all'
})

// ── Filtrado de la Lista de Eventos ───────────────────────────────────────
const filteredEvents = computed(() => {
  return events.value.filter(item => {
    const matchesLocation = activeLocationFilter.value === 'all' || item.location_type === activeLocationFilter.value
    const query = searchQuery.value.toLowerCase().trim()
    const matchesSearch = !query ||
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query)

    return matchesLocation && matchesSearch
  })
})

// ── Control de Modales ─────────────────────────────────────────────────────
function openCreateModal(): void {
  if (!canCreate.value) {
    alert('No tienes permisos para crear nuevos eventos.')
    return
  }

  alertMessage.value = null
  isEditing.value = false
  editingId.value = null
  selectedFiles.value = []
  calendarIconFile.value = null
  calendarIconPreview.value = null

  form.value = {
    school_id: isGlobalAdmin.value ? '' : (currentUser.value?.school_id || ''),
    title: '',
    description: '',
    location_type: 'inside',
    educational_level_id: '',
    group_id: 'all',
    event_date: '',
    status: 'scheduled',
    reminder_days_before: 1,
    gallery_id: null,

    sync_to_calendar: false,
    calendar_end_date: '',
    calendar_type: 'event',
  }
  showModal.value = true
}

function openEditModal(item: EventItem): void {
  if (!canEdit.value) {
    alert('No tienes permisos para editar este evento.')
    return
  }

  alertMessage.value = null
  isEditing.value = true
  editingId.value = item.id
  selectedFiles.value = []

  let formattedDate = ''
  if (item.event_date) {
    const d = new Date(item.event_date)
    if (!isNaN(d.getTime())) {
      formattedDate = d.toISOString().slice(0, 16)
    }
  }

  form.value = {
    school_id: item.school_id ? Number(item.school_id) : '',
    title: item.title,
    description: item.description,
    location_type: item.location_type,
    educational_level_id: item.educational_level_id,
    group_id: item.group_id ? Number(item.group_id) : 'all',
    event_date: formattedDate,
    status: item.status,
    reminder_days_before: item.reminder_days_before || 1,
    gallery_id: item.gallery?.id || null,

    sync_to_calendar: false,
    calendar_end_date: '',
    calendar_type: 'event',
  }
  showModal.value = true
}

function closeModal(): void {
  showModal.value = false
  alertMessage.value = null
  isEditing.value = false
  editingId.value = null
}

function handleFileSelect(event: Event): void {
  const target = event.target as HTMLInputElement
  if (target.files) {
    selectedFiles.value = Array.from(target.files)
  }
}

// ── Guardar / Actualizar ──────────────────────────────────────────────────
async function handleSubmit(): Promise<void> {
  if (!form.value.title.trim() || !form.value.description.trim() || !form.value.event_date || !form.value.educational_level_id || (isGlobalAdmin.value && !form.value.school_id)) {
    alertMessage.value = { type: 'error', text: 'Por favor, completa los campos requeridos.' }
    return
  }

  submitting.value = true
  alertMessage.value = null

  if (form.value.sync_to_calendar && !form.value.calendar_end_date) {
    alertMessage.value = { type: 'error', text: 'Define la fecha fin para el calendario escolar.' }
    return
  }

  const formData = new FormData()
  formData.append('title', form.value.title)
  formData.append('description', form.value.description)
  formData.append('location_type', form.value.location_type)
  formData.append('educational_level_id', String(form.value.educational_level_id))
  formData.append('group_id', form.value.group_id === 'all' ? '' : String(form.value.group_id))
  formData.append('event_date', form.value.event_date)
  formData.append('reminder_days_before', String(form.value.reminder_days_before))

  if (form.value.school_id) {
    formData.append('school_id', String(form.value.school_id))
  }

  formData.append('sync_to_calendar', form.value.sync_to_calendar ? '1' : '0')

  if (form.value.sync_to_calendar) {
    formData.append('calendar_end_date', form.value.calendar_end_date)
    formData.append('calendar_type', form.value.calendar_type)

    if (calendarIconFile.value) {
      formData.append('calendar_icon', calendarIconFile.value)
    }
  }

  if (isEditing.value) {
    formData.append('_method', 'PUT')

    formData.append('status', form.value.status)
    selectedFiles.value.forEach((file, index) => {
      formData.append(`media[${index}]`, file)
    })
  }

  try {
    let res
    if (isEditing.value && editingId.value) {
      res = await useApi(`events/${editingId.value}`).post(formData).json()
    } else {
      res = await useApi('events').post(formData).json()
    }

    if (res.response.value?.ok) {
      alertMessage.value = {
        type: 'success',
        text: isEditing.value ? 'Evento y galería actualizados con éxito.' : 'Evento agendado y álbum creado correctamente.'
      }
      setTimeout(() => {
        closeModal()
        fetchEvents()
      }, 1000)
    } else {
      alertMessage.value = { type: 'error', text: 'No se pudo guardar el evento.' }
    }
  } catch (error) {
    console.error('Error al guardar evento:', error)
    alertMessage.value = { type: 'error', text: 'Ocurrió un error inesperado de conexión.' }
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  fetchEvents()
  fetchCatalogs()
})

// ── Control de Permisos de Docente (Módulo Events) ─────────────────────────
const currentModulePermission = computed(() => {
  const permissions = currentUser.value?.permissions
  if (!Array.isArray(permissions)) return null
  return permissions.find(p => p.module_name === 'upcoming_events')
})

const canCreate = computed(() => {
  const role = currentUser.value?.role?.name || currentUser.value?.role
  if (role === 'Administrador' || role === 'admin' || isGlobalAdmin.value) return true
  return currentModulePermission.value?.can_add ?? false
})

const canEdit = computed(() => {
  const role = currentUser.value?.role?.name || currentUser.value?.role
  if (role === 'Administrador' || role === 'admin' || isGlobalAdmin.value) return true
  return currentModulePermission.value?.can_edit ?? false
})

</script>

<template>
  <div class="students-page">
    <header class="page-header">
      <div>
        <p class="page-eyebrow">Espacio Docente / Agenda</p>
        <h1 class="page-title">Próximos Eventos</h1>
      </div>

      <div class="toolbar-left-actions">
        <button v-if="canCreate" type="button" class="btn-blue" @click="openCreateModal">
          <Plus :size="16" />
          <span>Nuevo Evento</span>
        </button>
      </div>
    </header>

    <div class="list-toolbar">
      <div class="toolbar-left-actions">
        <div class="search-wrap">
          <Search :size="15" class="search-icon" />
          <input
              v-model="searchQuery"
              type="search"
              placeholder="Buscar evento o descripción..."
              class="field-input search-input"
          />
        </div>
      </div>
    </div>

    <div class="modal-tabs modal-tabs--equidistant">
      <button
          type="button"
          :class="['tab-link', { 'tab-link--active': activeLocationFilter === 'all' }]"
          @click="activeLocationFilter = 'all'"
      >
        <Calendar :size="14" />
        Todos
      </button>

      <button
          type="button"
          :class="['tab-link', { 'tab-link--active': activeLocationFilter === 'inside' }]"
          @click="activeLocationFilter = 'inside'"
      >
        <Building2 :size="14" />
        En el Colegio
      </button>

      <button
          type="button"
          :class="['tab-link', { 'tab-link--active': activeLocationFilter === 'outside' }]"
          @click="activeLocationFilter = 'outside'"
      >
        <Bus :size="14" />
        Fuera del Colegio
      </button>
    </div>

    <!-- Carga -->
    <div v-if="loading" class="list-state">
      <Loader :size="20" class="spin" />
      <span>Cargando eventos...</span>
    </div>

    <div v-else-if="filteredEvents.length === 0" class="list-state">
      <p>No se encontraron registros de eventos.</p>
    </div>

    <div v-else class="cards-container-wrapper">
      <div class="cards-grid">
        <EventCard
            v-for="item in filteredEvents"
            :key="item.id"
            :item="item"
            @edit="openEditModal"
        />
      </div>
    </div>
  </div>

  <!-- Modal Formulario -->
  <Transition name="fade">
    <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-card" style="max-width: 600px;">
        <div class="modal-header">
          <div>
            <h3 class="modal-title">{{ isEditing ? 'Editar Evento' : 'Nuevo Evento' }}</h3>
            <p class="modal-subtitle">Configura los detalles y agenda del evento futuro.</p>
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

            <div class="form-grid">
              <div v-if="isGlobalAdmin" class="field field--full">
                <label class="field-label">Plantel / Colegio <span class="req">*</span></label>
                <select v-model="form.school_id" class="field-input" required>
                  <option value="" disabled>Selecciona un plantel...</option>
                  <option v-for="school in schools" :key="school.id" :value="school.id">
                    {{ school.name }}
                  </option>
                </select>
              </div>

              <div class="field">
                <label class="field-label">Ubicación <span class="req">*</span></label>
                <select v-model="form.location_type" class="field-input">
                  <option value="inside">Dentro del Colegio</option>
                  <option value="outside">Fuera del Colegio</option>
                </select>
              </div>

              <div class="field">
                <label class="field-label">Título del Evento <span class="req">*</span></label>
                <input v-model="form.title" type="text" class="field-input" placeholder="Ej. Festival Deportivo" required />
              </div>

              <div class="field">
                <label class="field-label">Nivel Educativo <span class="req">*</span></label>
                <select v-model="form.educational_level_id" class="field-input" required>
                  <option value="" disabled>Seleccione nivel...</option>
                  <option v-for="level in educationalLevels" :key="level.id" :value="level.id">
                    {{ level.name }}
                  </option>
                </select>
              </div>

              <div class="field">
                <label class="field-label">Grupo <span class="req">*</span></label>
                <select v-model="form.group_id" class="field-input" :disabled="!form.educational_level_id">
                  <option value="all">Todos los grupos</option>
                  <option v-for="group in filteredGroups" :key="group.id" :value="group.id">
                    {{ group.full_group }}
                  </option>
                </select>
              </div>

              <div class="field">
                <label class="field-label">Fecha y Hora <span class="req">*</span></label>
                <input v-model="form.event_date" type="datetime-local" class="field-input" required />
              </div>

              <div class="field field--full field-checkbox-container">
                <label class="checkbox-label">
                  <input type="checkbox" v-model="form.sync_to_calendar" class="checkbox-input" />
                  <span>¿Registrar también en el Calendario Escolar?</span>
                </label>
              </div>

              <!-- Campos dinámicos del Calendario Escolar -->
              <template v-if="form.sync_to_calendar">
                <div class="field">
                  <label class="field-label">Fecha Fin (Calendario) <span class="req">*</span></label>
                  <input v-model="form.calendar_end_date" type="datetime-local" class="field-input" required />
                </div>

                <div class="field">
                  <label class="field-label">Tipo en Calendario <span class="req">*</span></label>
                  <select v-model="form.calendar_type" class="field-input" required>
                    <option value="event">Evento</option>
                    <option value="holiday">Día Festivo / Feriado</option>
                    <option value="vacation">Vacaciones</option>
                    <option value="administrative">Administrativo</option>
                    <option value="graduation">Graduación</option>
                  </select>
                </div>

                <div class="field field--full">
                  <label class="field-label">Imagen / Icono Referencial</label>
                  <div class="icon-upload-wrapper">
                    <div v-if="calendarIconPreview" class="icon-preview-box">
                      <img :src="calendarIconPreview" alt="Vista previa del icono" class="icon-img-preview" />
                    </div>

                    <div class="file-upload-box icon-file-box">
                      <input
                          type="file"
                          id="calendar-icon-input"
                          accept="image/*"
                          class="hidden-input"
                          @change="handleIconSelect"
                      />
                      <label for="calendar-icon-input" class="file-upload-label">
                        <ImageIcon :size="18" />
                        <span>{{ calendarIconFile ? calendarIconFile.name : 'Seleccionar imagen para el icono' }}</span>
                      </label>
                    </div>
                  </div>
                </div>
              </template>

              <div class="field">
                <label class="field-label">Recordatorio (Días antes)</label>
                <input v-model.number="form.reminder_days_before" type="number" min="0" class="field-input" />
              </div>

              <div v-if="isEditing" class="field field--full">
                <label class="field-label">Estatus del Evento <span class="req">*</span></label>
                <select v-model="form.status" class="field-input">
                  <option value="scheduled">Programado</option>
                  <option value="rescheduled">Reprogramado</option>
                  <option value="cancelled">Cancelado</option>
                  <option value="completed">Finalizado</option>
                </select>
              </div>

              <div v-if="isEditing" class="field field--full">
                <label class="field-label">Agregar Fotos/Videos al Álbum</label>
                <div class="file-upload-box">
                  <input type="file" id="media-input" multiple accept="image/*,video/*" class="hidden-input" @change="handleFileSelect" />
                  <label for="media-input" class="file-upload-label">
                    <Upload :size="18" />
                    <span>{{ selectedFiles.length ? `${selectedFiles.length} archivo(s) seleccionado(s)` : 'Añadir fotos o videos a la galería' }}</span>
                  </label>
                </div>
              </div>

              <div class="field field--full">
                <label class="field-label">Descripción <span class="req">*</span></label>
                <textarea v-model="form.description" class="field-input" style="height: 80px; padding: 10px;" required></textarea>
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn-filter" @click="closeModal">Cancelar</button>
            <button type="submit" class="btn-filter btn-filter--active" :disabled="submitting">
              <Loader v-if="submitting" :size="14" class="spin" />
              <span v-else>{{ isEditing ? 'Guardar Cambios' : 'Agendar Evento' }}</span>
            </button>
          </div>
        </form>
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
  width: 100%;
  margin: 0 auto;
}

.field-label {
  font-size: 12px;
  font-weight: 500;
  color: #0c1e3d;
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

.file-upload-box {
  border: 2px dashed #d8e2ed;
  border-radius: 8px;
  padding: 12px;
  background-color: #f8fafc;
  text-align: center;
}

.hidden-input {
  display: none;
}

.file-upload-label {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  color: #2563eb;
  font-size: 13px;
  font-weight: 600;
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
}

.icon-close:hover {
  background: #fef2f2;
  color: #ef4444;
}

.form-alert {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  border-radius: 8px;
  padding: 10px 14px;
  margin-bottom: 1.25rem;
}

.form-alert--success {
  background: #ecfdf5;
  color: #10b981;
}

.form-alert--error {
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

select.field-input {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%234A6FA5' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  padding-right: 32px;
  cursor: pointer;
}

.list-toolbar {
  display: flex;
  justify-content: space-between;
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

.toolbar-left-actions {
  display: flex;
  gap: 12px;
  align-items: center;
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
  background: linear-gradient(135deg, #2563EB 0%, #1D4ED8 40%, #1E40AF 70%, #0F172A 100%);
  box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.btn-blue:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.48);
}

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
}

.modal-tabs--equidistant .tab-link--active {
  background: rgba(255, 255, 255, 0.9);
  color: #244d8a;
  font-weight: 600;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
}

.field-checkbox-container {
  margin-top: 8px;
  padding: 10px 12px;
  background-color: #f1f5f9;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  font-weight: 600;
  color: #0c1e3d;
  cursor: pointer;
}

.checkbox-input {
  width: 16px;
  height: 16px;
  accent-color: #2563eb;
  cursor: pointer;
}

.icon-upload-wrapper {
  display: flex;
  align-items: center;
  gap: 12px;
}

.icon-file-box {
  flex: 1;
}

.icon-preview-box {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  border: 1px solid #d8e2ed;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #f8fafc;
}

.icon-img-preview {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>