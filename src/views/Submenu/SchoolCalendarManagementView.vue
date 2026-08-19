<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useApi } from '@/composables/useApi'
import {
  Plus, Search, Loader2, X, Calendar, Edit2, Trash2,
  Sun, Briefcase, Plane, GraduationCap, PartyPopper, Image as ImageIcon, Upload
} from 'lucide-vue-next'
import {CalendarEvent, School} from "@/types/types";

// Estados reactivos
const events = ref<CalendarEvent[]>([])
const schoolsCatalog = ref<School[]>([])
const loading = ref<boolean>(false)
const submitting = ref<boolean>(false)
const search = ref<string>('')
const selectedTypeFilter = ref<string>('')

// Modal y formulario
const showModal = ref<boolean>(false)
const isEditing = ref<boolean>(false)
const feedbackMessage = ref<{ type: 'success' | 'error'; text: string } | null>(null)

// Manejo del icono de imagen
const selectedIconFile = ref<File | null>(null)
const iconPreviewUrl = ref<string | null>(null)

const form = ref({
  id: null as number | null,
  school_id: '' as number | string,
  title: '',
  description: '',
  start_date: '',
  end_date: '',
  type: 'event' as CalendarEvent['type'],
  icon_marker: ''
})

onMounted(() => {
  fetchCurrentUser()
  fetchEvents()
  fetchSchools()
})

async function fetchEvents() {
  loading.value = true
  try {
    const { data } = await useApi('school-calendar').get().json<{ data: CalendarEvent[] }>()
    if (data.value?.data) {
      events.value = data.value.data
    }
  } finally {
    loading.value = false
  }
}

async function fetchSchools(): Promise<void> {
  try {
    const { data } = await useApi('schools').get().json<{ status: boolean; data?: School[] }>()
    if (data.value?.data) {
      schoolsCatalog.value = data.value.data
    }
  } catch (error) {
    console.error('Error al cargar planteles/escuelas:', error)
  }
}

async function fetchCurrentUser() {
  try {
    const { data } = await useApi('me').get().json<{ data: any }>() // O la ruta que use tu backend (ej. 'auth/me')
    if (data.value) {
      currentUser.value = data.value.data || data.value
      isGlobalAdmin.value = !currentUser.value.school_id
    }
  } catch (e) {
    console.error('No se pudo obtener el usuario actual', e)
  }
}

// Filtrado de eventos
const filteredEvents = computed(() => {
  return events.value.filter(evt => {
    const matchesSearch = !search.value.trim() ||
        evt.title.toLowerCase().includes(search.value.toLowerCase()) ||
        (evt.description && evt.description.toLowerCase().includes(search.value.toLowerCase()))

    const matchesType = !selectedTypeFilter.value || evt.type === selectedTypeFilter.value

    return matchesSearch && matchesType
  })
})

function handleIconChange(e: Event) {
  const target = e.target as HTMLInputElement
  if (target.files && target.files[0]) {
    const file = target.files[0]
    selectedIconFile.value = file
    iconPreviewUrl.value = URL.createObjectURL(file)
  }
}

function resetForm() {
  form.value = {
    id: null,
    school_id: currentUser.value?.school_id || '',
    title: '',
    description: '',
    start_date: '',
    end_date: '',
    type: 'event',
    icon_marker: ''
  }
  selectedIconFile.value = null
  iconPreviewUrl.value = null
  feedbackMessage.value = null
}

function openCreateModal() {
  if (!canCreate.value) return

  isEditing.value = false
  resetForm()
  showModal.value = true
}

function openEditModal(evt: CalendarEvent) {
  if (!canEdit.value) return

  isEditing.value = true
  resetForm()
  form.value = {
    id: evt.id,
    school_id: evt.school_id || currentUser.value?.school_id || '',
    title: evt.title,
    description: evt.description || '',
    start_date: evt.start,
    end_date: evt.end,
    type: evt.type,
    icon_marker: evt.icon || ''
  }

  if (evt.icon) {
    iconPreviewUrl.value = evt.icon.startsWith('http') ? evt.icon : `/storage/${evt.icon}`
  }

  showModal.value = true
}

function closeModal() {
  showModal.value = false
  resetForm()
}

async function handleSubmit() {
  if (!form.value.title || !form.value.start_date || !form.value.end_date) return

  if (isGlobalAdmin.value && !form.value.school_id) {
    feedbackMessage.value = { type: 'error', text: 'Selecciona un plantel para el evento.' }
    return
  }

  submitting.value = true
  feedbackMessage.value = null

  // Construir FormData para soportar la imagen subida
  const formData = new FormData()
  if (form.value.school_id) {
    formData.append('school_id', String(form.value.school_id))
  }
  formData.append('title', form.value.title)
  formData.append('description', form.value.description || '')
  formData.append('start_date', form.value.start_date)
  formData.append('end_date', form.value.end_date)
  formData.append('type', form.value.type)

  if (selectedIconFile.value) {
    formData.append('icon_marker', selectedIconFile.value)
  }

  try {
    let response, error
    if (isEditing.value && form.value.id) {
      formData.append('_method', 'PUT')
      ;({ response, error } = await useApi(`school-calendar/${form.value.id}`).post(formData).json())
    } else {
      ;({ response, error } = await useApi('school-calendar').post(formData).json())
    }

    if (!error.value && response.value?.ok) {
      closeModal()
      await fetchEvents()
    } else {
      feedbackMessage.value = {
        type: 'error',
        text: 'Ocurrió un error al procesar el evento. Verifique los datos.'
      }
    }
  } finally {
    submitting.value = false
  }
}

async function handleDelete(id: number) {
  if(!canDelete.value) return
  if (!confirm('¿Está seguro de eliminar este registro del calendario?')) return

  const { response, error } = await useApi(`school-calendar/${id}`).delete().json()
  if (!error.value && response.value?.ok) {
    await fetchEvents()
  }
}

function getTypeLabel(type: CalendarEvent['type']): string {
  const map: Record<CalendarEvent['type'], string> = {
    holiday: 'Día Festivo / Inhábil',
    administrative: 'Administrativo',
    vacation: 'Vacaciones',
    graduation: 'Graduación',
    event: 'Evento Escolar'
  }
  return map[type] || 'Evento'
}

function getTypeBadgeClass(type: CalendarEvent['type']): string {
  const map: Record<CalendarEvent['type'], string> = {
    holiday: 'badge-holiday',
    administrative: 'badge-admin',
    vacation: 'badge-vacation',
    graduation: 'badge-graduation',
    event: 'badge-event'
  }
  return map[type] || 'badge-event'
}

function formatDateRange(start: string, end: string): string {
  if (!start) return ''
  if (start === end || !end) return start
  return `${start} al ${end}`
}

function getIconUrl(path?: string | null): string {
  if (!path) return ''
  if (path.startsWith('http') || path.startsWith('/storage/')) {
    return path
  }
  return `/storage/${path}`
}

// ── Control de Permisos (Módulo School Calendar) ──────────────────────────
const currentUser = ref<any>(null)
const isGlobalAdmin = ref<boolean>(false)

const currentModulePermission = computed(() => {
  const permissions = currentUser.value?.permissions
  if (!Array.isArray(permissions)) return null
  return permissions.find(p => p.module_name === 'school_calendar')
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

const canDelete = computed(() => {
  const role = currentUser.value?.role?.name || currentUser.value?.role
  if (role === 'Administrador' || role === 'admin' || isGlobalAdmin.value) return true
  return currentModulePermission.value?.can_delete ?? false
})
</script>

<template>
  <div class="students-page">
    <div class="page-header">
      <div>
        <p class="page-eyebrow">CALENDARIO ESCOLAR</p>
        <h1 class="page-title">Fechas e Informes Institucionales</h1>
      </div>
      <button v-if="canCreate" class="btn-blue" @click="openCreateModal">
        <Plus :size="16" /> Agregar Fecha / Evento
      </button>
    </div>

    <!-- Barra de Búsqueda y Pestañas de Filtrado -->
    <div class="filter-section">
      <div class="search-wrap" style="margin-top: 1rem; margin-bottom: 0.5rem">
        <Search class="search-icon" :size="16" />
        <input
            v-model="search"
            type="search"
            class="field-input search-input"
            placeholder="Buscar por título o descripción..."
            style="padding-left: 2.3rem"
        />
      </div>

      <div class="tabs-toolbar">
        <div class="tabs-container">
          <button
              type="button"
              :class="['tab-item', { 'tab-item--active': selectedTypeFilter === '' }]"
              @click="selectedTypeFilter = ''"
          >
            <Calendar :size="14" />
            <span>Todos</span>
          </button>

          <button
              type="button"
              :class="['tab-item', { 'tab-item--active': selectedTypeFilter === 'holiday' }]"
              @click="selectedTypeFilter = 'holiday'"
          >
            <Sun :size="14" />
            <span>Día Festivo</span>
          </button>

          <button
              type="button"
              :class="['tab-item', { 'tab-item--active': selectedTypeFilter === 'vacation' }]"
              @click="selectedTypeFilter = 'vacation'"
          >
            <Plane :size="14" />
            <span>Vacaciones</span>
          </button>

          <button
              type="button"
              :class="['tab-item', { 'tab-item--active': selectedTypeFilter === 'administrative' }]"
              @click="selectedTypeFilter = 'administrative'"
          >
            <Briefcase :size="14" />
            <span>Administrativo</span>
          </button>

          <button
              type="button"
              :class="['tab-item', { 'tab-item--active': selectedTypeFilter === 'graduation' }]"
              @click="selectedTypeFilter = 'graduation'"
          >
            <GraduationCap :size="14" />
            <span>Graduación</span>
          </button>

          <button
              type="button"
              :class="['tab-item', { 'tab-item--active': selectedTypeFilter === 'event' }]"
              @click="selectedTypeFilter = 'event'"
          >
            <PartyPopper :size="14" />
            <span>Evento Escolar</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Contenedor Principal -->
    <div class="cards-container-wrapper">
      <div v-if="loading" class="list-state">
        <Loader2 class="spin" :size="20" /> Cargando calendario escolar...
      </div>

      <div v-else-if="filteredEvents.length === 0" class="list-state">
        No se encontraron registros en el calendario escolar.
      </div>

      <div v-else class="cards-list">
        <div
            v-for="item in filteredEvents"
            :key="item.id"
            class="comm-card"
        >
          <div class="comm-card__header">
            <div class="comm-card__badges-group">
              <span class="comm-card__badge" :class="getTypeBadgeClass(item.type)">
                <Sun v-if="item.type === 'holiday'" :size="12" />
                <Briefcase v-else-if="item.type === 'administrative'" :size="12" />
                <Plane v-else-if="item.type === 'vacation'" :size="12" />
                <GraduationCap v-else-if="item.type === 'graduation'" :size="12" />
                <PartyPopper v-else :size="12" />
                {{ getTypeLabel(item.type) }}
              </span>
            </div>

            <div class="card-actions">
              <button v-if="canEdit" class="btn-icon-action" title="Editar" @click="openEditModal(item)">
                <Edit2 :size="14" />
              </button>
              <button v-if="canDelete" class="btn-icon-action btn-icon-action--danger" title="Eliminar" @click="handleDelete(item.id)">
                <Trash2 :size="14" />
              </button>
            </div>
          </div>

          <div class="comm-card__body">
            <div class="comm-card__title-row">
              <!-- Muestra la imagen del icono si existe -->
              <img
                  v-if="item.icon"
                  :src="getIconUrl(item.icon)"
                  alt="Icono referente"
                  class="comm-card__icon-img"
              />
              <h2 class="comm-card__title">{{ item.title }}</h2>
            </div>

            <p v-if="item.description" class="comm-card__description">
              {{ item.description }}
            </p>

            <div class="comm-card__event-box">
              <div class="comm-card__meta-item">
                <Calendar class="meta-icon" :size="15" />
                <span>{{ formatDateRange(item.start, item.end) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal Formulario -->
    <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-card">
        <div class="modal-header">
          <div>
            <h2 class="modal-title">{{ isEditing ? 'Editar Registro' : 'Nuevo Registro de Calendario' }}</h2>
            <p class="modal-subtitle">Dar de alta fechas importantes y eventos institucionales.</p>
          </div>
          <button type="button" class="icon-close" @click="closeModal">
            <X :size="18" />
          </button>
        </div>

        <div class="modal-body">
          <div v-if="feedbackMessage" class="form-alert" :class="`form-alert--${feedbackMessage.type}`">
            {{ feedbackMessage.text }}
          </div>

          <form id="calendarForm" @submit.prevent="handleSubmit" class="form-grid">
            <!-- Select de Plantel Visible Solo para Usuarios sin school_id (Admin Global) -->
            <div v-if="isGlobalAdmin" class="field field--full">
              <label class="field-label">Plantel / Escuela <span class="req">*</span></label>
              <select v-model="form.school_id" class="field-input" required>
                <option value="" disabled>Selecciona un plantel...</option>
                <option v-for="school in schoolsCatalog" :key="school.id" :value="school.id">
                  {{ school.name }}
                </option>
              </select>
            </div>

            <div class="field field--full">
              <label class="field-label">Título del evento / fecha <span class="req">*</span></label>
              <input
                  v-model="form.title"
                  type="text"
                  class="field-input"
                  placeholder="Ej. Inicio del Ciclo Escolar 2026-2027"
                  required
              />
            </div>

            <div class="field field--full">
              <label class="field-label">Tipo de fecha <span class="req">*</span></label>
              <select v-model="form.type" class="field-input" required>
                <option value="holiday">Día Festivo / Inhábil</option>
                <option value="vacation">Vacaciones</option>
                <option value="administrative">Administrativo / CTE</option>
                <option value="graduation">Graduación</option>
                <option value="event">Evento Escolar</option>
              </select>
            </div>

            <!-- Selector de Imagen para Icono Referencial -->
            <div class="field field--full">
              <label class="field-label">Imagen / Icono Referencial</label>
              <div class="icon-upload-container">
                <div v-if="iconPreviewUrl" class="icon-preview-box">
                  <img :src="iconPreviewUrl" alt="Vista previa del icono" class="icon-preview-img" />
                </div>

                <div class="file-upload-box">
                  <input
                      type="file"
                      id="icon-upload-input"
                      accept="image/*"
                      class="hidden-file-input"
                      @change="handleIconChange"
                  />
                  <label for="icon-upload-input" class="file-upload-label">
                    <Upload :size="16" />
                    <span>{{ selectedIconFile ? selectedIconFile.name : 'Subir imagen para el evento' }}</span>
                  </label>
                </div>
              </div>
            </div>

            <div class="field">
              <label class="field-label">Fecha de inicio <span class="req">*</span></label>
              <input
                  v-model="form.start_date"
                  type="date"
                  class="field-input"
                  required
              />
            </div>

            <div class="field">
              <label class="field-label">Fecha de fin <span class="req">*</span></label>
              <input
                  v-model="form.end_date"
                  type="date"
                  class="field-input"
                  required
              />
            </div>

            <div class="field field--full">
              <label class="field-label">Descripción o detalles</label>
              <textarea
                  v-model="form.description"
                  rows="3"
                  class="field-input"
                  style="height: auto; padding: 10px 12px;"
                  placeholder="Información relevante acerca de la suspensión de clases, actividades, etc."
              ></textarea>
            </div>
          </form>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn-edit-card" @click="closeModal">Cancelar</button>
          <button
              type="submit"
              form="calendarForm"
              class="btn-blue"
              :disabled="submitting"
          >
            <Loader2 v-if="submitting" class="spin" :size="16" />
            <span>{{ isEditing ? 'Guardar Cambios' : 'Registrar Evento' }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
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
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.btn-blue:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.48);
}

/* --- Layout base --- */
.students-page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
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
  color: #64748B;
  margin: 0 0 4px;
}

.page-title {
  font-size: 1.6rem;
  font-weight: 700;
  color: #0C1E3D;
  margin: 0;
  letter-spacing: -0.4px;
}

/* Toolbar */
.toolbar-left-actions {
  display: flex;
  gap: 12px;
  align-items: center;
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
  color: #64748B;
  pointer-events: none;
}
.search-input {
  padding-left: 36px;
}

.type-select {
  width: 190px;
}

.list-count {
  font-size: 12px;
  color: #64748B;
  white-space: nowrap;
}

/* Contenedor Translucido */
.cards-container-wrapper {
  width: 100%;
  background: rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 16px;
  padding: 1.25rem;
  box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.05);
}

.cards-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  width: 80%;
  margin: 0 auto;
}

/* Tarjeta de Evento */
.comm-card {
  width: 100%;
  display: flex;
  flex-direction: column;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(12px);
  border: 1px solid #D8E2ED;
  border-radius: 12px;
  padding: 1.25rem 1.5rem;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
  box-sizing: border-box;
}

.comm-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(12, 30, 61, 0.08);
  border-color: #4A6FA5;
}

.comm-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.75rem;
}

.comm-card__badges-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.comm-card__badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  font-size: 11px;
  font-weight: 600;
  border-radius: 6px;
}

/* Badges por tipo */
.badge-holiday { background-color: #FEE2E2; color: #991B1B; }
.badge-admin { background-color: #E0F2FE; color: #0369A1; }
.badge-vacation { background-color: #FEF3C7; color: #92400E; }
.badge-graduation { background-color: #F3E8FF; color: #6B21A8; }
.badge-event { background-color: #DCFCE7; color: #166534; }

.card-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.btn-icon-action {
  background: #F4F7FA;
  border: 1px solid #D8E2ED;
  border-radius: 6px;
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #0C1E3D;
  transition: all 0.2s;
}

.btn-icon-action:hover {
  background: #EEF2F8;
  border-color: #2563EB;
  color: #2563EB;
}

.btn-icon-action--danger:hover {
  background: #FEE2E2;
  border-color: #EF4444;
  color: #EF4444;
}

/* Contenido de Tarjeta */
.comm-card__body {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.comm-card__title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.comm-card__icon-img {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  object-fit: cover;
  border: 1px solid #D8E2ED;
}

.comm-card__title {
  font-size: 1.1rem;
  font-weight: 700;
  color: #0C1E3D;
  margin: 0;
  line-height: 1.35;
}

.comm-card__description {
  font-size: 13.5px;
  color: #475569;
  margin: 0.1rem 0 0.5rem;
  line-height: 1.5;
}

.comm-card__event-box {
  display: flex;
  align-items: center;
  gap: 1.5rem;
  padding: 8px 12px;
  background-color: #F4F7FA;
  border-radius: 8px;
  border: 1px solid rgba(216, 226, 237, 0.6);
  width: fit-content;
  margin-top: 4px;
}

.comm-card__meta-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #0C1E3D;
}

.meta-icon {
  color: #2563EB;
}

/* Input de Archivo para Icono */
.icon-upload-container {
  display: flex;
  align-items: center;
  gap: 10px;
}

.icon-preview-box {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  border: 1px solid #D8E2ED;
  overflow: hidden;
  background: #F8FAFC;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.icon-preview-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.file-upload-box {
  flex: 1;
  border: 1.5px dashed #D8E2ED;
  border-radius: 8px;
  background: #F8FAFC;
  padding: 8px 12px;
  transition: border-color 0.2s;
}

.file-upload-box:hover {
  border-color: #2563EB;
}

.hidden-file-input {
  display: none;
}

.file-upload-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: #2563EB;
  cursor: pointer;
}

/* Inputs & Formulario */
.field-input {
  height: 40px;
  border-radius: 8px;
  border: 1.5px solid #D8E2ED;
  background-color: #F4F7FA;
  font-size: 13px;
  color: #0C1E3D;
  padding: 0 12px;
  width: 100%;
  box-sizing: border-box;
}

.field-input:focus {
  border-color: #2563EB;
  background-color: #FFFFFF;
  outline: none;
}

.btn-edit-card {
  height: 36px;
  padding: 0 14px;
  font-size: 12px;
  font-weight: 600;
  border-radius: 6px;
  border: 1.5px solid #D8E2ED;
  background-color: #FFFFFF;
  color: #0C1E3D;
  cursor: pointer;
}

/* Modal */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(6px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.modal-card {
  width: 100%;
  max-width: 580px;
  background: #FFF;
  border-radius: 12px;
  border: 1px solid #D8E2ED;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.15);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-header {
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid #D8E2ED;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.modal-title {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
  color: #0C1E3D;
}

.modal-subtitle {
  margin: 2px 0 0;
  font-size: 12px;
  color: #64748B;
}

.modal-body {
  padding: 1.5rem;
  max-height: 480px;
  overflow-y: auto;
}

.modal-footer {
  padding: 1rem 1.5rem;
  border-top: 1px solid #D8E2ED;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  background: #F8FAFC;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field--full {
  grid-column: 1 / -1;
}

.field-label {
  font-size: 12px;
  font-weight: 600;
  color: #0C1E3D;
}

.req { color: #EF4444; }

.icon-close {
  background: transparent;
  border: none;
  color: #64748B;
  cursor: pointer;
}

.form-alert {
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 12.5px;
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 1rem;
}

.form-alert--error { background: #FEE2E2; color: #991B1B; }

.list-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 3rem;
  color: #64748B;
}

.spin {
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Toolbar y Filtros */
.filter-section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
}

.tabs-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.tabs-container {
  display: flex;
  align-items: center;
  gap: 6px;
  background-color: #f1f5f9;
  padding: 4px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  overflow-x: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.tabs-container::-webkit-scrollbar {
  display: none;
}

.tab-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  font-size: 12.5px;
  font-weight: 600;
  color: #64748b;
  background: transparent;
  border: none;
  border-radius: 7px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
}

.tab-item:hover {
  color: #0c1e3d;
  background-color: rgba(255, 255, 255, 0.5);
}

.tab-item--active {
  background-color: #ffffff;
  color: #2563eb;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.search-wrap {
  position: relative;
  width: 100%;
  max-width: 380px;
}
</style>