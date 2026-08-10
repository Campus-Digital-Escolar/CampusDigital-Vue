<script setup lang="ts">
import { ref, computed, onMounted, type Component } from 'vue'
import { useApi } from '@/composables/useApi'
import {
  Calendar as CalendarIcon, Plus, Search, Loader2, X, Filter,
  Building, GraduationCap, Plane, AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, MoreVertical, Edit2, Trash2
} from 'lucide-vue-next'

// --- Tipos e Interfaces ---
interface SchoolCalendarEvent {
  id: number
  title: string
  description: string | null
  start: string
  end: string
  type: 'holiday' | 'administrative' | 'vacation' | 'graduation' | 'event'
  icon: string | null
}

// --- Estados Reactivos ---
const events = ref<SchoolCalendarEvent[]>([])
const loading = ref<boolean>(false)
const searchQuery = ref<string>('')
const selectedTypeFilter = ref<string>('all')

// Navegación de Mes en Calendario
const currentDate = ref(new Date())

// Estado Modal & Formulario
const showModal = ref<boolean>(false)
const isEditing = ref<boolean>(false)
const submitting = ref<boolean>(false)
const alertMessage = ref<{ type: 'success' | 'error'; text: string } | null>(null)

const form = ref({
  id: null as number | null,
  school_id: 1, // ID por defecto de la escuela
  title: '',
  description: '',
  start_date: '',
  end_date: '',
  type: 'event' as 'holiday' | 'administrative' | 'vacation' | 'graduation' | 'event',
  icon_marker: ''
})

// --- Catálogo de Tipos ---
const eventTypes: { value: string; label: string; color: string; bg: string; icon: Component }[] = [
  { value: 'holiday', label: 'Día Festivo', color: '#EF4444', bg: '#FEE2E2', icon: Building },
  { value: 'vacation', label: 'Vacaciones', color: '#F59E0B', bg: '#FEF3C7', icon: Plane },
  { value: 'graduation', label: 'Graduación', color: '#8B5CF6', bg: '#EDE9FE', icon: GraduationCap },
  { value: 'administrative', label: 'Administrativo', color: '#3B82F6', bg: '#DBEAFE', icon: Filter },
  { value: 'event', label: 'Evento Escolar', color: '#10B981', bg: '#D1FAE5', icon: CalendarIcon }
]

// --- Carga de Datos ---
async function fetchEvents() {
  loading.value = true
  try {
    const { data } = await useApi('school-calendar').get().json<{ data: SchoolCalendarEvent[] }>()
    if (data.value?.data) {
      events.value = data.value.data
    }
  } catch (error) {
    console.error('Error al cargar el calendario escolar:', error)
  } finally {
    loading.value = false
  }
}

// --- Métodos de Calendario ---
const currentMonthYearLabel = computed(() => {
  return currentDate.value.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
})

function prevMonth() {
  currentDate.value = new Date(currentDate.value.getFullYear(), currentDate.value.getMonth() - 1, 1)
}

function nextMonth() {
  currentDate.value = new Date(currentDate.value.getFullYear(), currentDate.value.getMonth() + 1, 1)
}

function goToToday() {
  currentDate.value = new Date()
}

// Días del mes formateados para la cuadrícula
const calendarDays = computed(() => {
  const year = currentDate.value.getFullYear()
  const month = currentDate.value.getMonth()

  const firstDayOfMonth = new Date(year, month, 1)
  const lastDayOfMonth = new Date(year, month + 1, 0)

  // Ajustar día de inicio (0 = Domingo -> Lunes como primer día)
  let startingDayOfWeek = firstDayOfMonth.getDay() - 1
  if (startingDayOfWeek === -1) startingDayOfWeek = 6

  const days = []

  // Días del mes anterior (relleno)
  const prevMonthLastDay = new Date(year, month, 0).getDate()
  for (let i = startingDayOfWeek - 1; i >= 0; i--) {
    const dateStr = new Date(year, month - 1, prevMonthLastDay - i).toISOString().split('T')[0]
    days.push({ dayNumber: prevMonthLastDay - i, dateStr, isCurrentMonth: false })
  }

  // Días del mes actual
  for (let i = 1; i <= lastDayOfMonth.getDate(); i++) {
    const d = new Date(Date.UTC(year, month, i))
    const dateStr = d.toISOString().split('T')[0]
    days.push({ dayNumber: i, dateStr, isCurrentMonth: true })
  }

  return days
})

// --- Filtrado ---
const filteredEvents = computed(() => {
  return events.value.filter(e => {
    const matchesSearch = !searchQuery.value ||
        e.title.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
        (e.description && e.description.toLowerCase().includes(searchQuery.value.toLowerCase()))

    const matchesType = selectedTypeFilter.value === 'all' || e.type === selectedTypeFilter.value

    return matchesSearch && matchesType
  })
})

function getEventsForDate(dateStr: string) {
  return filteredEvents.value.filter(e => {
    const start = e.start ? e.start.substring(0, 10) : ''
    const end = e.end ? e.end.substring(0, 10) : start
    return dateStr >= start && dateStr <= end
  })
}

function getTypeMeta(type: string) {
  return eventTypes.find(t => t.value === type) || eventTypes[4]
}

// --- Operaciones Modal ---
function resetForm() {
  form.value = {
    id: null,
    school_id: 1,
    title: '',
    description: '',
    start_date: '',
    end_date: '',
    type: 'event',
    icon_marker: ''
  }
}

function openCreateModal(dateStr?: string) {
  alertMessage.value = null
  isEditing.value = false
  resetForm()

  if (dateStr) {
    form.value.start_date = dateStr
    form.value.end_date = dateStr
  }

  showModal.value = true
}

function openEditModal(eventItem: SchoolCalendarEvent) {
  alertMessage.value = null
  isEditing.value = true
  resetForm()

  form.value = {
    id: eventItem.id,
    school_id: 1,
    title: eventItem.title,
    description: eventItem.description || '',
    start_date: eventItem.start ? eventItem.start.substring(0, 10) : '',
    end_date: eventItem.end ? eventItem.end.substring(0, 10) : '',
    type: eventItem.type,
    icon_marker: eventItem.icon || ''
  }

  showModal.value = true
}

function closeModal() {
  showModal.value = false
  resetForm()
  alertMessage.value = null
}

async function handleSubmit() {
  if (!form.value.title || !form.value.start_date || !form.value.end_date) {
    alertMessage.value = { type: 'error', text: 'Por favor, llena los campos requeridos.' }
    return
  }

  submitting.value = true
  alertMessage.value = null

  try {
    let apiCall
    if (isEditing.value && form.value.id) {
      apiCall = useApi(`school-calendar/${form.value.id}`).put(form.value).json()
    } else {
      apiCall = useApi('school-calendar').post(form.value).json()
    }

    const { response, error } = await apiCall

    if (!error.value && response.value?.ok) {
      alertMessage.value = {
        type: 'success',
        text: isEditing.value ? 'Evento actualizado correctamente.' : 'Evento registrado exitosamente.'
      }
      setTimeout(() => {
        closeModal()
        fetchEvents()
      }, 800)
    } else {
      alertMessage.value = { type: 'error', text: 'Error al procesar la solicitud.' }
    }
  } catch (e) {
    alertMessage.value = { type: 'error', text: 'Ocurrió un error inesperado de conexión.' }
  } finally {
    submitting.value = false
  }
}

async function handleDelete(id: number) {
  if (!confirm('¿Estás seguro de eliminar este evento del calendario escolar?')) return
  try {
    const { response } = await useApi(`school-calendar/${id}`).delete().json()
    if (response.value?.ok) {
      fetchEvents()
    }
  } catch (e) {
    console.error('Error eliminando evento:', e)
  }
}

onMounted(() => {
  fetchEvents()
})
</script>

<template>
  <div class="students-page">
    <!-- Encabezado Estilo Sistema -->
    <header class="page-header">
      <div>
        <p class="page-eyebrow">COMUNICACIÓN INSTITUCIONAL</p>
        <h1 class="page-title">Calendario Escolar</h1>
      </div>
    </header>

    <div class="list-toolbar">
      <div class="toolbar-left-actions">
        <div class="search-wrap">
          <Search :size="15" class="search-icon" />
          <input
              v-model="searchQuery"
              type="search"
              placeholder="Buscar en el calendario..."
              class="field-input search-input"
          />
        </div>
      </div>

      <div class="calendar-nav-controls">
        <button type="button" class="btn-edit-card" @click="goToToday">Hoy</button>
        <div class="nav-arrows">
          <button type="button" class="icon-nav-btn" @click="prevMonth">
            <ChevronLeft :size="18" />
          </button>

          <span class="month-title-label">{{ currentMonthYearLabel }}</span>

          <button type="button" class="icon-nav-btn" @click="nextMonth">
            <ChevronRight :size="18" />
          </button>
        </div>
      </div>
    </div>

    <div class="modal-tabs modal-tabs--equidistant">
      <button
          type="button"
          :class="['tab-link', { 'tab-link--active': selectedTypeFilter === 'all' }]"
          @click="selectedTypeFilter = 'all'"
      >
        Todos
      </button>

      <button
          v-for="t in eventTypes"
          :key="t.value"
          type="button"
          :class="['tab-link', { 'tab-link--active': selectedTypeFilter === t.value }]"
          @click="selectedTypeFilter = t.value"
      >
        <span class="legend-dot" :style="{ backgroundColor: t.color }"></span>
        {{ t.label }}
      </button>
    </div>

    <div v-if="loading" class="list-state">
      <Loader2 :size="20" class="spin" />
      <span>Cargando calendario escolar...</span>
    </div>

    <div v-else class="cards-container-wrapper">
      <div class="calendar-grid-header">
        <div class="day-header-cell">Lun</div>
        <div class="day-header-cell">Mar</div>
        <div class="day-header-cell">Mié</div>
        <div class="day-header-cell">Jue</div>
        <div class="day-header-cell">Vie</div>
        <div class="day-header-cell">Sáb</div>
        <div class="day-header-cell">Dom</div>
      </div>

      <div class="calendar-grid-body">
        <div
            v-for="(day, index) in calendarDays"
            :key="index"
            :class="['calendar-day-cell', { 'day-muted': !day.isCurrentMonth }]"
            @dblclick="openCreateModal(day.dateStr)"
        >
          <div class="day-cell-header">
            <span class="day-number">{{ day.dayNumber }}</span>
            <button
                type="button"
                class="add-day-btn"
                title="Agregar evento este día"
                @click="openCreateModal(day.dateStr)"
            >
              <Plus :size="12" />
            </button>
          </div>

          <div class="day-events-list">
            <!-- Evaluamos los eventos del día directamente -->
            <template v-for="evt in getEventsForDate(day.dateStr)" :key="evt.id">
              <div
                  class="calendar-event-chip"
                  :class="{ 'calendar-event-chip--icon-only': getEventsForDate(day.dateStr).length === 1 }"
                  :style="{
                    backgroundColor: getTypeMeta(evt.type).bg,
                    color: getTypeMeta(evt.type).color,
                    borderLeft: `3px solid ${getTypeMeta(evt.type).color}`
                  }"
                  :title="evt.title + (evt.description ? ' - ' + evt.description : '')"
              >
                <!-- CASO 1: Si hay 1 solo evento -->
                <template v-if="getEventsForDate(day.dateStr).length === 1">
                  <!-- Si el evento tiene una imagen/icono registrado, mostramos la imagen -->
                  <img
                      v-if="evt.icon"
                      :src="evt.icon"
                      :alt="evt.title"
                      class="chip-custom-img"
                  />
                  <!-- Si no tiene imagen registrada, mostramos el icono por defecto del tipo -->
                  <component
                      v-else
                      :is="getTypeMeta(evt.type).icon"
                      :size="14"
                      class="chip-icon-only"
                  />
                </template>

                <!-- CASO 2: Si hay 2 o más eventos, mostramos el título completo -->
                <span v-else class="chip-title">{{ evt.title }}</span>

                <div class="chip-actions">
                  <button type="button" @click.stop="openEditModal(evt)">
                    <Edit2 :size="10" />
                  </button>
                  <button type="button" @click.stop="handleDelete(evt.id)">
                    <Trash2 :size="10" />
                  </button>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Modal de Creación / Edición -->
  <Transition name="fade">
    <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-card" style="max-width: 580px;">
        <div class="modal-header">
          <div>
            <h3 class="modal-title">{{ isEditing ? 'Editar Evento' : 'Nuevo Evento de Calendario' }}</h3>
            <p class="modal-subtitle">Dar de alta información en el calendario escolar.</p>
          </div>
          <button type="button" class="icon-close" @click="closeModal">
            <X :size="18" />
          </button>
        </div>

        <form id="calendarForm" @submit.prevent="handleSubmit">
          <div class="modal-body">
            <div v-if="alertMessage" :class="['form-alert', `form-alert--${alertMessage.type}`]">
              <CheckCircle2 v-if="alertMessage.type === 'success'" :size="16" />
              <AlertCircle v-else :size="16" />
              <span>{{ alertMessage.text }}</span>
            </div>

            <div class="form-grid" style="grid-template-columns: repeat(2, minmax(0, 1fr));">
              <div class="field field--full">
                <label class="field-label">Título del evento <span class="req">*</span></label>
                <input
                    v-model="form.title"
                    type="text"
                    class="field-input"
                    placeholder="Ej. Fin de Bimensual / Suspensión de Labores"
                    required
                />
              </div>

              <div class="field">
                <label class="field-label">Tipo de evento <span class="req">*</span></label>
                <select v-model="form.type" class="field-input">
                  <option v-for="t in eventTypes" :key="t.value" :value="t.value">
                    {{ t.label }}
                  </option>
                </select>
              </div>

              <div class="field">
                <label class="field-label">Icono o imagen</label>
                <div style="display: flex; gap: 8px; align-items: center;">
                  <input
                      v-model="form.icon_marker"
                      type="url"
                      class="field-input"
                      placeholder="https://ejemplo.com/imagen.png"
                  />
                  <img
                      v-if="form.icon_marker"
                      :src="form.icon_marker"
                      alt="Preview"
                      style="width: 32px; height: 32px; border-radius: 4px; object-fit: cover;"
                  />
                </div>
              </div>

              <div class="field">
                <label class="field-label">Fecha de inicio <span class="req">*</span></label>
                <input v-model="form.start_date" type="date" class="field-input" required />
              </div>

              <div class="field">
                <label class="field-label">Fecha de término <span class="req">*</span></label>
                <input v-model="form.end_date" type="date" class="field-input" required />
              </div>

              <div class="field field--full">
                <label class="field-label">Descripción o notas</label>
                <textarea
                    v-model="form.description"
                    class="field-input"
                    style="height: 70px; padding: 10px;"
                    placeholder="Detalles sobre las actividades de esta fecha..."
                ></textarea>
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn-edit-card" @click="closeModal">Cancelar</button>
            <button type="submit" class="btn-blue" :disabled="submitting">
              <Loader2 v-if="submitting" class="spin" :size="16" />
              <span>{{ isEditing ? 'Guardar Cambios' : 'Registrar Evento' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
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

/* Toolbar & Filtros */
.list-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.toolbar-left-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
}

.search-wrap {
  position: relative;
  width: 260px;
}

.search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: #64748B;
}

.search-input {
  padding-left: 36px;
}


/* Navegación Calendario */
.calendar-nav-controls {
  display: flex;
  align-items: center;
  gap: 12px;
}

.nav-arrows {
  display: flex;
  align-items: center;
  gap: 8px;
}

.month-title-label {
  font-weight: 700;
  font-size: 14px;
  color: #0C1E3D;
  text-transform: capitalize;
  min-width: 130px;
  text-align: center;
}

.icon-nav-btn {
  background: #FFFFFF;
  border: 1px solid #D8E2ED;
  border-radius: 6px;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #0C1E3D;
  transition: all 0.2s;
}

.icon-nav-btn:hover {
  background: #EEF2F8;
  border-color: #2563EB;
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

/* Grilla Calendario */
.calendar-grid-header {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 1px;
  background: #E2E8F0;
  border-radius: 8px 8px 0 0;
  overflow: hidden;
}

.day-header-cell {
  background: #F8FAFC;
  padding: 10px;
  text-align: center;
  font-weight: 700;
  font-size: 12px;
  color: #64748B;
  text-transform: uppercase;
}

.calendar-grid-body {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 1px;
  background: #E2E8F0;
  border-radius: 0 0 8px 8px;
  overflow: hidden;
}

.calendar-day-cell {
  background: #FFFFFF;
  min-height: 100px;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  transition: background 0.15s;
}

.calendar-day-cell:hover {
  background: #F8FAFC;
}

.day-muted {
  background: #FAFAFA;
  opacity: 0.55;
}

.day-cell-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2px;
}

.day-number {
  font-size: 12px;
  font-weight: 700;
  color: #0C1E3D;
}

.add-day-btn {
  opacity: 0;
  background: #EEF2F8;
  border: none;
  border-radius: 4px;
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #2563EB;
  transition: opacity 0.15s;
}

.calendar-day-cell:hover .add-day-btn {
  opacity: 1;
}

/* Event Chips */
.day-events-list {
  display: flex;
  flex-direction: column;
  gap: 3px;
  overflow-y: auto;
  max-height: 85px;
}

.calendar-event-chip {
  padding: 3px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.calendar-event-chip--icon-only {
  flex: 1;
  justify-content: center;
  align-items: center;
  padding: 4px;
  min-height: 50px;
}

.chip-icon-only {
  display: block;
  width: 24px;
  height: 24px;
}

.chip-title {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.chip-actions {
  display: none;
  align-items: center;
  gap: 4px;
}

.calendar-event-chip:hover .chip-actions {
  display: flex;
}

.chip-actions button {
  background: transparent;
  border: none;
  cursor: pointer;
  color: currentColor;
  opacity: 0.8;
  padding: 0;
}

.chip-actions button:hover {
  opacity: 1;
}

/* Tab de Leyendas */
.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
  margin-right: 4px;
}

.modal-tabs {
  display: flex;
  gap: 6px;
  border-bottom: 1px solid #D8E2ED;
  padding-bottom: 8px;
}

.tab-link {
  background: transparent;
  border: none;
  padding: 6px 12px;
  font-size: 12.5px;
  font-weight: 600;
  color: #64748B;
  cursor: pointer;
  border-radius: 6px;
  display: flex;
  align-items: center;
  gap: 4px;
}

.tab-link--active {
  background: #EEF2F8;
  color: #2563EB;
}

/* Botones y Formulario */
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

.btn-blue {
  height: 40px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 16px;
  border-radius: 8px;
  border: none;
  font-size: 13px;
  font-weight: 700;
  color: #FFFFFF;
  cursor: pointer;
  background: linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%);
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
}

.btn-edit-card {
  height: 32px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 600;
  border-radius: 6px;
  border: 1.5px solid #D8E2ED;
  background-color: #FFFFFF;
  color: #0C1E3D;
  cursor: pointer;
}

/* Modal Overlay & Cards */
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

.req {
  color: #EF4444;
}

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

.form-alert--success {
  background: #D1FAE5;
  color: #065F46;
}

.form-alert--error {
  background: #FEE2E2;
  color: #991B1B;
}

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

.chip-custom-img {
  width: 28px;
  height: 28px;
  border-radius: 4px;
  object-fit: cover;
  display: block;
}
</style>