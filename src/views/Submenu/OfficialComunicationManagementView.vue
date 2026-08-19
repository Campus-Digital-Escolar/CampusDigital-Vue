<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useApi } from '@/composables/useApi'
import type { OfficialCommunication, SignerUser, School } from '@/types/types'
import OfficialCommunicationPreviewModal from '@/components/OfficialCommunicationPreviewModal.vue'
import {
  Search, Loader, Plus, X, AlertCircle, CheckCircle2,
  FileText, Send, Trash2, Edit3, ShieldAlert,
  Info, Calendar, Sparkles, CheckSquare, Square, Printer, Paperclip, UploadCloud
} from 'lucide-vue-next'

const showPreview = ref(false)
const selectedCommunication = ref<OfficialCommunication | null>(null)

// ── Estado Principal ──────────────────────────────────────────────────────
const communications = ref<OfficialCommunication[]>([])
const loading = ref<boolean>(false)
const searchQuery = ref<string>('')
const activeCategoryFilter = ref<string>('all')

// ── Catalogos y Listas Auxiliares ──────────────────────────────────────────
const signersList = ref<SignerUser[]>([])
const loadingSigners = ref<boolean>(false)
const schoolsCatalog = ref<School[]>([])

const tagSuggestions = ref<string[]>([])
const showTagDropdown = ref<boolean>(false)
const searchingTags = ref<boolean>(false)

// ── Archivos Adjuntos ─────────────────────────────────────────────────────
const selectedFiles = ref<File[]>([])
const fileInputRef = ref<HTMLInputElement | null>(null)

// ── Catálogos y Estado del Combobox de Adjetivos ───────────────────────────
const adjectiveTags = ref<{ id: number; name: string; type: string }[]>([])
const adjectiveQuery = ref<string>('')
const selectedAdjectiveId = ref<number | null>(null)
const showAdjectiveDropdown = ref<boolean>(false)

// ── Estado del Modal y Formulario ──────────────────────────────────────────
const showModal = ref<boolean>(false)
const isEditing = ref<boolean>(false)
const editingId = ref<number | null>(null)
const submitting = ref<boolean>(false)
const alertMessage = ref<{ type: 'success' | 'error'; text: string } | null>(null)

const form = ref({
  school_id: '' as number | string,
  created_by: 1,
  title: '',
  category: 'Información General' as OfficialCommunication['category'],
  adjective_emotion: '',
  body: '',
  requires_signature: false,
  signed_by: null as number | null,
  status: 'published' as 'draft' | 'published' | 'deleted',
})

// ── Carga de Datos y Catálogos ─────────────────────────────────────────────
async function fetchCommunications(): Promise<void> {
  loading.value = true
  try {
    const { data } = await useApi('official-communications').get().json()
    if (data.value?.data) {
      communications.value = data.value.data
    }
  } catch (error) {
    console.error('Error al cargar comunicados oficiales:', error)
  } finally {
    loading.value = false
  }
}

async function fetchSigners(): Promise<void> {
  loadingSigners.value = true
  try {
    const { data } = await useApi('official-communications/signers').get().json()
    if (data.value?.data) {
      signersList.value = data.value.data
    }
  } catch (error) {
    console.error('Error al cargar lista de firmantes:', error)
  } finally {
    loadingSigners.value = false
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

async function fetchCurrentUser(): Promise<void> {
  try {
    const {data} = await useApi('me').get().json()
    if (data.value?.data) {
      currentUser.value = data.value.data
    }
  } catch (error) {
    console.error('Error al obtener el usuario autenticado:', error)
  }
}

async function fetchAdjectiveCatalog() {
  const { data } = await useApi('post-tags-catalog').get().json<{ data: any[] }>()
  if (data.value?.data) {
    adjectiveTags.value = data.value.data.filter(t => t.type === 'emotion' || t.type === 'value')
  }
}

const filteredAdjectiveOptions = computed(() => {
  if (!adjectiveQuery.value.trim()) return adjectiveTags.value
  const q = adjectiveQuery.value.toLowerCase()
  return adjectiveTags.value.filter(tag => tag.name.toLowerCase().includes(q))
})

function selectAdjectiveTag(tag: { id: number; name: string }) {
  selectedAdjectiveId.value = tag.id
  adjectiveQuery.value = tag.name
  form.value.adjective_emotion = tag.name
  showAdjectiveDropdown.value = false
}

function handleAdjectiveInput() {
  selectedAdjectiveId.value = null
  form.value.adjective_emotion = adjectiveQuery.value
  showAdjectiveDropdown.value = true
}

function handleAdjectiveBlur() {
  setTimeout(() => {
    showAdjectiveDropdown.value = false
  }, 200)
}

// Función para resolver o registrar dinámicamente adjetivos no existentes
async function resolveAdjectiveTagId(query: string, selectedId: number | null): Promise<number | null> {
  const trimmed = query.trim()
  if (!trimmed) return null
  if (selectedId) return selectedId

  const existing = adjectiveTags.value.find(t => t.name.toLowerCase() === trimmed.toLowerCase())
  if (existing) return existing.id

  const { data, error } = await useApi('post-tags-catalog').post({
    name: trimmed,
    type: 'emotion'
  }).json<{ data: any }>()

  if (!error.value && data.value?.data) {
    const newTag = data.value.data
    adjectiveTags.value.push(newTag)
    return newTag.id
  }

  return null
}

// ── Autocompletado de Adjetivos / Emociones ────────────────────────────────
let searchTimeout: ReturnType<typeof setTimeout>
function handleTagInput() {
  clearTimeout(searchTimeout)
  const query = form.value.adjective_emotion.trim()

  if (!query) {
    tagSuggestions.value = []
    showTagDropdown.value = false
    return
  }

  searchTimeout = setTimeout(async () => {
    searchingTags.value = true
    try {
      const { data } = await useApi(`official-communications/search-adjectives?q=${encodeURIComponent(query)}`).get().json()
      if (data.value?.data) {
        tagSuggestions.value = data.value.data
        showTagDropdown.value = tagSuggestions.value.length > 0
      }
    } catch (error) {
      console.error('Error buscando etiquetas:', error)
    } finally {
      searchingTags.value = false
    }
  }, 250)
}

function selectTagSuggestion(tag: string) {
  form.value.adjective_emotion = tag
  showTagDropdown.value = false
  tagSuggestions.value = []
}

// ── Manejo de Archivos Adjuntos ───────────────────────────────────────────
function handleFileUpload(event: Event) {
  const target = event.target as HTMLInputElement
  if (target.files) {
    const filesArray = Array.from(target.files)
    selectedFiles.value.push(...filesArray)
  }
}

function removeFile(index: number) {
  selectedFiles.value.splice(index, 1)
}

function triggerFileInput() {
  fileInputRef.value?.click()
}

// ── Observador de Firma ───────────────────────────────────────────────────
watch(() => form.value.requires_signature, (val) => {
  if (val && signersList.value.length === 0) {
    fetchSigners()
  }
  if (!val) {
    form.value.signed_by = null
  }
})

// ── Filtrado Reactivo ──────────────────────────────────────────────────────
const filteredCommunications = computed(() => {
  return communications.value.filter(item => {
    const matchesCategory = activeCategoryFilter.value === 'all' || item.category === activeCategoryFilter.value
    const query = searchQuery.value.toLowerCase().trim()
    const matchesSearch = !query ||
        item.title.toLowerCase().includes(query) ||
        item.body.toLowerCase().includes(query) ||
        (item.sender && item.sender.toLowerCase().includes(query))

    return matchesCategory && matchesSearch
  })
})

// ── Control de Modales ─────────────────────────────────────────────────────
function openCreateModal(): void {
  if (!canCreate.value) return

  alertMessage.value = null
  isEditing.value = false
  editingId.value = null
  selectedFiles.value = []
  tagSuggestions.value = []
  showTagDropdown.value = false

  form.value = {
    school_id: currentUser.value?.school_id || '',
    created_by: currentUser.value?.id || 1,
    title: '',
    category: 'Información General',
    adjective_emotion: '',
    body: '',
    requires_signature: false,
    signed_by: null,
    status: 'published'
  }
  showModal.value = true
}

function openEditModal(item: OfficialCommunication): void {
  if (!canEdit.value) return

  alertMessage.value = null
  isEditing.value = true
  editingId.value = item.id
  selectedFiles.value = []
  tagSuggestions.value = []
  showTagDropdown.value = false

  if (item.requires_signature && signersList.value.length === 0) {
    fetchSigners()
  }

  form.value = {
    school_id: item.school_id || currentUser.value?.school_id || '',
    created_by: item.created_by || currentUser.value?.id || 1,
    title: item.title,
    category: item.category,
    adjective_emotion: item.adjective_emotion || '',
    body: item.body,
    requires_signature: item.requires_signature,
    signed_by: item.signer ? item.signer.id : null,
    status: item.status
  }
  showModal.value = true
}

function closeModal(): void {
  showModal.value = false
  alertMessage.value = null
  isEditing.value = false
  editingId.value = null
  showTagDropdown.value = false
}

// ── Envío de Formulario multipart/form-data ──────────────────────────────
async function handleSubmit(): Promise<void> {
  if (!form.value.title.trim() || !form.value.body.trim()) {
    alertMessage.value = { type: 'error', text: 'Por favor, completa los campos requeridos.' }
    return
  }

  if (isGlobalAdmin.value && !form.value.school_id) {
    alertMessage.value = { type: 'error', text: 'Selecciona un plantel para el comunicado.' }
    return
  }

  if (form.value.requires_signature && !form.value.signed_by) {
    alertMessage.value = { type: 'error', text: 'Selecciona al usuario que firmará el comunicado.' }
    return
  }

  submitting.value = true
  alertMessage.value = null

  // Construcción de FormData para soportar la subida de archivos
  const formData = new FormData()
  if (form.value.school_id) {
    formData.append('school_id', String(form.value.school_id))
  }
  formData.append('created_by', String(form.value.created_by))
  formData.append('title', form.value.title)
  formData.append('category', form.value.category)
  if (form.value.adjective_emotion) {
    formData.append('adjective_emotion', form.value.adjective_emotion)
  }
  formData.append('body', form.value.body)
  formData.append('requires_signature', form.value.requires_signature ? '1' : '0')
  if (form.value.requires_signature && form.value.signed_by) {
    formData.append('signed_by', String(form.value.signed_by))
  }

  // Al crear se envía status = 'published' por defecto; al editar se toma el seleccionado
  formData.append('status', isEditing.value ? form.value.status : 'published')

  // Agregar archivos
  selectedFiles.value.forEach((file) => {
    formData.append('attachments[]', file)
  })

  const finalAdjectiveId = await resolveAdjectiveTagId(adjectiveQuery.value, selectedAdjectiveId.value)

  if (adjectiveQuery.value) {
    formData.append('adjective_emotion', adjectiveQuery.value)
  }
  if (finalAdjectiveId) {
    formData.append('adjective_tag_id', String(finalAdjectiveId))
  }

  try {
    let res
    if (isEditing.value && editingId.value) {
      formData.append('_method', 'PUT')
      res = await useApi(`official-communications/${editingId.value}`).post(formData).json()
    } else {
      res = await useApi('official-communications').post(formData).json()
    }

    if (res.response.value?.ok) {
      alertMessage.value = {
        type: 'success',
        text: isEditing.value ? 'Comunicado actualizado con éxito.' : 'Comunicado oficial emitido correctamente.'
      }
      setTimeout(() => {
        closeModal()
        fetchCommunications()
      }, 1000)
    } else {
      alertMessage.value = { type: 'error', text: 'Ocurrió un error al procesar la solicitud.' }
    }
  } catch (error) {
    console.error('Error al guardar comunicado:', error)
    alertMessage.value = { type: 'error', text: 'Ocurrió un error inesperado de conexión.' }
  } finally {
    submitting.value = false
  }
}

// ── Eliminar Comunicado ───────────────────────────────────────────────────
async function handleDelete(id: number): Promise<void> {
  if(!canDelete.value) return

  if (!confirm('¿Estás seguro de eliminar este comunicado oficial?')) return
  try {
    const res = await useApi(`official-communications/${id}`).delete().json()
    if (res.response.value?.ok) {
      fetchCommunications()
    }
  } catch (error) {
    console.error('Error al eliminar comunicado:', error)
  }
}

function getCategoryBadgeClass(category: OfficialCommunication['category']): string {
  switch (category) {
    case 'Urgente': return 'badge-urgente'
    case 'Información General': return 'badge-info'
    case 'Aviso de Evento': return 'badge-evento'
    case 'Modificación de Calendario': return 'badge-calendario'
    default: return 'badge-default'
  }
}

function openPreview(item: OfficialCommunication) {
  selectedCommunication.value = item
  showPreview.value = true
}

function handleBlur(): void {
  setTimeout(() => {
    showTagDropdown.value = false
  }, 200)
}

function getStatusBadge(status: OfficialCommunication['status'] | string) {
  switch (status) {
    case 'published':
      return { label: 'Publicado', class: 'status-published' }
    case 'draft':
      return { label: 'Borrador', class: 'status-draft' }
    case 'deleted':
      return { label: 'Eliminado', class: 'status-deleted' }
    default:
      return { label: status, class: 'status-default' }
  }
}

onMounted(() => {
  fetchCommunications()
  fetchAdjectiveCatalog()
  fetchCurrentUser()
  fetchSchools()
})

// ── Control de Permisos (Módulo Official Communications) ──────────────────
const currentUser = ref<any>(null)

const isGlobalAdmin = computed(() => {
  if (!currentUser.value) return false
  return !currentUser.value.school_id
})

const currentModulePermission = computed(() => {
  if (!currentUser.value) return null

  const permissions = currentUser.value?.permissions
  if (!Array.isArray(permissions)) return null
  return permissions.find(p => p.module_name === 'official_comunications')
})

const canCreate = computed(() => {
  if (!currentUser.value) return false

  const role = currentUser.value?.role?.name || currentUser.value?.role
  if (role === 'Administrador' || role === 'admin' || isGlobalAdmin.value) return true
  return currentModulePermission.value?.can_add ?? false
})

const canEdit = computed(() => {
  if (!currentUser.value) return false

  const role = currentUser.value?.role?.name || currentUser.value?.role
  if (role === 'Administrador' || role === 'admin' || isGlobalAdmin.value) return true
  return currentModulePermission.value?.can_edit ?? false
})

const canDelete = computed(() => {
  if (!currentUser.value) return false

  const role = currentUser.value?.role?.name || currentUser.value?.role
  if (role === 'Administrador' || role === 'admin' || isGlobalAdmin.value) return true
  return currentModulePermission.value?.can_delete ?? false
})
</script>

<template>
  <div class="students-page">
    <!-- Encabezado de Página -->
    <header class="page-header">
      <div>
        <p class="page-eyebrow">Dirección General / Institucional</p>
        <h1 class="page-title">Comunicados Oficiales</h1>
      </div>

      <div class="toolbar-left-actions">
        <button v-if="canCreate" type="button" class="btn-blue" @click="openCreateModal">
          <Plus :size="16" />
          <span>Nuevo Comunicado</span>
        </button>
      </div>
    </header>

    <!-- Barra de Búsqueda y Herramientas -->
    <div class="list-toolbar">
      <div class="search-wrap">
        <Search :size="15" class="search-icon" />
        <input
            v-model="searchQuery"
            type="search"
            placeholder="Buscar comunicado por título o contenido..."
            class="field-input search-input"
        />
      </div>
      <span class="list-count">{{ filteredCommunications.length }} registro(s) encontrado(s)</span>
    </div>

    <!-- Pestañas de Filtrado por Categoría -->
    <div class="modal-tabs--equidistant">
      <button
          type="button"
          :class="['tab-link', { 'tab-link--active': activeCategoryFilter === 'all' }]"
          @click="activeCategoryFilter = 'all'"
      >
        <FileText :size="14" />
        Todos
      </button>
      <button
          type="button"
          :class="['tab-link', { 'tab-link--active': activeCategoryFilter === 'Urgente' }]"
          @click="activeCategoryFilter = 'Urgente'"
      >
        <ShieldAlert :size="14" />
        Urgentes
      </button>
      <button
          type="button"
          :class="['tab-link', { 'tab-link--active': activeCategoryFilter === 'Información General' }]"
          @click="activeCategoryFilter = 'Información General'"
      >
        <Info :size="14" />
        Información
      </button>
      <button
          type="button"
          :class="['tab-link', { 'tab-link--active': activeCategoryFilter === 'Aviso de Evento' }]"
          @click="activeCategoryFilter = 'Aviso de Evento'"
      >
        <Sparkles :size="14" />
        Eventos
      </button>
      <button
          type="button"
          :class="['tab-link', { 'tab-link--active': activeCategoryFilter === 'Modificación de Calendario' }]"
          @click="activeCategoryFilter = 'Modificación de Calendario'"
      >
        <Calendar :size="14" />
        Calendario
      </button>
    </div>

    <!-- Estado de Carga -->
    <div v-if="loading" class="list-state">
      <Loader :size="20" class="spin" />
      <span>Cargando comunicados oficiales...</span>
    </div>

    <!-- Estado Vacío -->
    <div v-else-if="filteredCommunications.length === 0" class="list-state">
      <p>No se encontraron registros de comunicados oficiales.</p>
    </div>

    <!-- Listado de Tarjetas -->
    <div v-else class="cards-container-wrapper">
      <div class="cards-grid">
        <div
            v-for="item in filteredCommunications"
            :key="item.id"
            class="card-item-wrapper"
        >
          <div class="comunication-card">
            <div class="comunication-card__header">
              <div class="header-title-area">
                <span :class="['category-badge', getCategoryBadgeClass(item.category)]">
                  {{ item.category }}
                </span>
                <span v-if="item.adjective_emotion" class="emotion-tag">
                  {{ item.adjective_emotion }}
                </span>
                <h3 class="comunication-title">{{ item.title }}</h3>
              </div>
              <span :class="['status-pill', getStatusBadge(item.status).class]">
                {{ getStatusBadge(item.status).label }}
              </span>
            </div>

            <div v-if="item.attachments && item.attachments.length > 0" class="attachments-preview">
              <Paperclip :size="12" />
              <span>{{ item.attachments.length }} adjunto(s)</span>
            </div>

            <div class="comunication-card__footer">
              <div class="footer-info">
                <span>Emitido por: <strong>{{ item.sender || 'Dirección General' }}</strong></span>
                <span v-if="item.requires_signature" class="signature-needed">
                  • Requiere Firma ({{ item.signer?.name || 'Asignado' }})
                </span>
              </div>
              <div class="card-edit-overlay">
                <button type="button" class="btn-edit-card" @click="openPreview(item)">
                  <Printer :size="14" />
                  <span>Imprimir</span>
                </button>
                <button v-if="canEdit" type="button" class="btn-edit-card" @click="openEditModal(item)">
                  <Edit3 :size="14" />
                </button>
                <button v-if="canDelete" type="button" class="btn-edit-card btn-delete" @click="handleDelete(item.id)">
                  <Trash2 :size="14" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Modal Formulario -->
  <Transition name="fade">
    <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-card" style="max-width: 720px;">
        <div class="modal-header">
          <div>
            <h3 class="modal-title">{{ isEditing ? 'Editar Comunicado Oficial' : 'Emite Comunicado Oficial' }}</h3>
            <p class="modal-subtitle">Configura los detalles, avisos y firma del comunicado institucional.</p>
          </div>
          <button type="button" class="icon-close" @click="closeModal">
            <X :size="18" />
          </button>
        </div>

        <form @submit.prevent="handleSubmit">
          <div class="modal-body">
            <div v-if="alertMessage" :class="['form-alert', `form-alert--${alertMessage.type}`]">
              <CheckCircle2 :size="16" v-if="alertMessage.type === 'success'"/>
              <AlertCircle :size="16" v-else/>
              <span>{{ alertMessage.text }}</span>
            </div>

            <div class="form-grid">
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

              <!-- Título -->
              <div class="field field--full">
                <label class="field-label">Título del Comunicado <span class="req">*</span></label>
                <input
                    v-model="form.title"
                    type="text"
                    class="field-input"
                    placeholder="Ej. Suspensión de clases presenciales por contingencia"
                    required
                />
              </div>

              <!-- Categoría -->
              <div class="field">
                <label class="field-label">Categoría <span class="req">*</span></label>
                <select v-model="form.category" class="field-input" required>
                  <option value="Urgente">Urgente</option>
                  <option value="Información General">Información General</option>
                  <option value="Aviso de Evento">Aviso de Evento</option>
                  <option value="Modificación de Calendario">Modificación de Calendario</option>
                </select>
              </div>

              <!-- Adjetivo Emocional con Buscador Dinámico -->
              <div class="field custom-combobox-container">
                <label class="field-label">Tono / Adjetivo Emocional</label>
                <div class="combobox-wrap">
                  <input
                      v-model="adjectiveQuery"
                      type="text"
                      class="field-input"
                      placeholder="Escribe o busca un tono (ej. Formal, Urgente, Reflexivo)..."
                      @input="handleAdjectiveInput"
                      @focus="showAdjectiveDropdown = true"
                      @blur="handleAdjectiveBlur"
                  />

                  <div v-if="showAdjectiveDropdown" class="combobox-dropdown">
                    <div
                        v-for="tag in filteredAdjectiveOptions"
                        :key="tag.id"
                        class="combobox-item"
                        @mousedown="selectAdjectiveTag(tag)"
                    >
                      <span>{{ tag.name }}</span>
                      <CheckCircle2 :size="14" class="check-icon" v-if="selectedAdjectiveId === tag.id"/>
                    </div>

                    <div
                        v-if="filteredAdjectiveOptions.length === 0 && adjectiveQuery.trim()"
                        class="combobox-item combobox-item--new"
                    >
                      Se registrará como nuevo tono: "<strong>{{ adjectiveQuery.trim() }}</strong>"
                    </div>
                  </div>
                </div>
              </div>

              <!-- Cuerpo del Comunicado -->
              <div class="field field--full">
                <label class="field-label">Cuerpo del comunicado <span class="req">*</span></label>
                <textarea
                    v-model="form.body"
                    class="field-input textarea-input"
                    placeholder="Redacta el cuerpo del comunicado..."
                    required
                ></textarea>
              </div>

              <!-- Select de Estatus Solo Visible al Editar -->
              <div v-if="isEditing" class="field field--full">
                <label class="field-label">Estado de Publicación <span class="req">*</span></label>
                <select v-model="form.status" class="field-input">
                  <option value="published">Publicado</option>
                  <option value="draft">Borrador</option>
                  <option value="deleted">Eliminado</option>
                </select>
              </div>

              <!-- Firma Institucional y Seleccionar Firmante -->
              <div class="field field--full field-checkbox-container">
                <div class="field-checkbox">
                  <label class="field-label">Firma Digital Institucional</label>
                  <button
                      type="button"
                      class="checkbox-button"
                      @click="form.requires_signature = !form.requires_signature"
                  >
                    <CheckSquare :size="18" class="checkbox-icon active" v-if="form.requires_signature"/>
                    <Square :size="18" class="checkbox-icon" v-else/>
                    <span>Requiere acuse/firma de entera conformidad</span>
                  </button>
                </div>

                <!-- Select Dinámico de Usuarios con Firma Registrar -->
                <div v-if="form.requires_signature" class="field signer-select-box">
                  <label class="field-label">Seleccionar Firmante <span class="req">*</span></label>
                  <div class="select-loading-wrap">
                    <select v-model="form.signed_by" class="field-input" required>
                      <option :value="null" disabled>-- Selecciona un usuario --</option>
                      <option v-for="signer in signersList" :key="signer.id" :value="signer.id">
                        {{ signer.full_name }}
                      </option>
                    </select>
                    <Loader :size="14" class="spin select-spinner" v-if="loadingSigners"/>
                  </div>
                </div>
              </div>

              <!-- Apartado para Subir Archivos Adjuntos -->
              <div class="field field--full attachments-section">
                <label class="field-label">Archivos Adjuntos</label>

                <input
                    ref="fileInputRef"
                    type="file"
                    multiple
                    class="hidden-file-input"
                    @change="handleFileUpload"
                />

                <div class="upload-dropzone" @click="triggerFileInput">
                  <UploadCloud :size="24" class="upload-icon"/>
                  <p class="upload-text">Haz clic aquí para seleccionar o arrastrar archivos</p>
                  <span class="upload-hint">Soporta PDF, PNG, JPG, DOCX (Máx. 10MB por archivo)</span>
                </div>

                <!-- Lista de Archivos Seleccionados en Cola -->
                <div v-if="selectedFiles.length > 0" class="files-list">
                  <div v-for="(file, idx) in selectedFiles" :key="idx" class="file-tag-item">
                    <Paperclip :size="14"/>
                    <span class="file-name">{{ file.name }}</span>
                    <span class="file-size">({{ (file.size / 1024).toFixed(1) }} KB)</span>
                    <button type="button" class="btn-remove-file" @click.stop="removeFile(idx)">
                      <X :size="14"/>
                    </button>
                  </div>
                </div>
              </div>

            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn-filter" @click="closeModal">Cancelar</button>
            <button type="submit" class="btn-filter btn-filter--active" :disabled="submitting">
              <Loader :size="14" class="spin" v-if="submitting"/>
              <Send :size="14" v-else/>
              <span>{{ isEditing ? 'Guardar Cambios' : 'Emitir Comunicado' }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </Transition>

  <!-- Previsualización e Impresión -->
  <OfficialCommunicationPreviewModal
      :show="showPreview"
      :communication="selectedCommunication"
      @close="showPreview = false"
  />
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
  gap: 1.25rem;
  width: 100%;
  max-width: 850px;
  margin: 0 auto;
}

.card-item-wrapper {
  position: relative;
  display: flex;
  flex-direction: column;
}

.comunication-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.comunication-card__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}

.header-title-area {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.comunication-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: #0c1e3d;
  margin: 0;
  width: 100%;
}

.category-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 20px;
  text-transform: uppercase;
}

.badge-urgente { background: #fee2e2; color: #ef4444; }
.badge-info { background: #e0f2fe; color: #0284c7; }
.badge-evento { background: #fef3c7; color: #d97706; }
.badge-calendario { background: #f3e8ff; color: #9333ea; }

.emotion-tag {
  font-size: 11px;
  background: #f1f5f9;
  color: #475569;
  padding: 2px 8px;
  border-radius: 6px;
  font-style: italic;
}

.status-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
}

.status-pill.status-published {
  background-color: #dcfce7;
  color: #15803d;
}

.status-pill.status-draft {
  background-color: #f1f5f9;
  color: #64748b;
}

.status-pill.status-deleted {
  background-color: #fee2e2;
  color: #b91c1c;
}

.comunication-intro, .comunication-closure {
  font-size: 13.5px;
  color: #334155;
  margin: 0;
  line-height: 1.5;
}

.key-points-box {
  background: #f8fafc;
  border-left: 3px solid #2563eb;
  padding: 10px 14px;
  border-radius: 0 8px 8px 0;
}

.key-points-title {
  font-size: 12px;
  font-weight: 700;
  color: #0c1e3d;
  display: block;
  margin-bottom: 4px;
}

.key-points-box ul {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  color: #475569;
}

.comunication-card__footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px solid #f1f5f9;
  padding-top: 0.75rem;
  margin-top: 0.25rem;
  font-size: 12px;
  color: #64748b;
}

.signature-needed {
  color: #d97706;
  font-weight: 600;
}

.card-edit-overlay {
  display: flex;
  gap: 6px;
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
  transition: all 0.2s ease;
}

.btn-edit-card:hover {
  border-color: #2563EB;
  background-color: #2563EB;
  color: #FFFFFF;
}

.btn-delete:hover {
  border-color: #ef4444;
  background-color: #ef4444;
  color: #ffffff;
}

/* Campos e Inputs */
.textarea-input {
  height: 75px;
  padding: 8px 12px;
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

.btn-add-teacher:hover {
  background-color: #2563EB;
  color: #FFFFFF;
  border-color: #2563EB;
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
  gap: 6px;
  background: #EEF2F8;
  color: #0C1E3D;
  padding: 4px 10px;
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
  padding: 0;
}

.field-checkbox {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.checkbox-button {
  display: flex;
  align-items: center;
  gap: 8px;
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 8px 0;
  font-size: 13px;
  color: #0C1E3D;
}

.checkbox-icon {
  color: #94A3B8;
}

.checkbox-icon.active {
  color: #2563EB;
}

/* Estilos de maquetación general */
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

.req { color: #C9A84C; }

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

.list-count {
  font-size: 12px;
  color: #64748b;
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

/* Modales */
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
  max-height: 480px;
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

/* ── Estilos de Autocompletado ─────────────────────────────────────── */
.autocomplete-wrapper {
  position: relative;
}

.input-spinner {
  position: absolute;
  right: 12px;
  top: 36px;
  color: #64748b;
}

.suggestions-dropdown {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
  z-index: 50;
  max-height: 160px;
  overflow-y: auto;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}

.suggestion-item {
  padding: 8px 12px;
  font-size: 13px;
  color: #334155;
  cursor: pointer;
  transition: background 0.15s ease;
}

.suggestion-item:hover {
  background: #f1f5f9;
  color: #2563eb;
}

/* ── Estilos para Firma y Selección ─────────────────────────────────── */
.field-checkbox-container {
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: #f8fafc;
  padding: 12px;
  border-radius: 8px;
  border: 1px dashed #cbd5e1;
}

.signer-select-box {
  margin-top: 4px;
}

.select-loading-wrap {
  position: relative;
}

.select-spinner {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: #64748b;
}

/* ── Estilos de Carga de Archivos ────────────────────────────────────── */
.attachments-section {
  margin-top: 6px;
}

.hidden-file-input {
  display: none;
}

.upload-dropzone {
  border: 2px dashed #cbd5e1;
  border-radius: 8px;
  padding: 16px;
  text-align: center;
  background: #f8fafc;
  cursor: pointer;
  transition: all 0.2s ease;
}

.upload-dropzone:hover {
  border-color: #2563eb;
  background: #eff6ff;
}

.upload-icon {
  color: #2563eb;
  margin-bottom: 4px;
}

.upload-text {
  font-size: 13px;
  font-weight: 600;
  color: #1e293b;
  margin: 0;
}

.upload-hint {
  font-size: 11px;
  color: #64748b;
}

.files-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.file-tag-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #e2e8f0;
  color: #334155;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 12px;
}

.file-name {
  font-weight: 600;
}

.file-size {
  color: #64748b;
  font-size: 11px;
}

.btn-remove-file {
  background: transparent;
  border: none;
  cursor: pointer;
  color: #ef4444;
  display: flex;
  align-items: center;
  padding: 0;
  margin-left: 2px;
}

.attachments-preview {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #2563eb;
  font-weight: 600;
  margin-top: 6px;
}

/* Contenedor y Desplegable del Combobox */
.custom-combobox-container {
  position: relative;
}

.combobox-wrap {
  position: relative;
  width: 100%;
}

.combobox-dropdown {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  background: #FFFFFF;
  border: 1.5px solid #D8E2ED;
  border-radius: 8px;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1);
  max-height: 180px;
  overflow-y: auto;
  z-index: 50;
  padding: 4px;
}

.combobox-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  font-size: 13px;
  color: #0C1E3D;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.combobox-item:hover {
  background-color: #EEF2F8;
}

.combobox-item--new {
  color: #2563EB;
  font-style: italic;
  background-color: #F4F7FA;
}

.check-icon {
  color: #2563EB;
}
</style>