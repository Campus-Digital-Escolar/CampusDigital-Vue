<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useApi } from '@/composables/useApi'
import PostCard from "@/components/PostCard.vue"
import type { Post, PostTagCatalog, Student, School } from '@/types/types'
import {
  Plus, Search, Loader2, X, Tag, Heart, Users, FileText, Image as ImageIcon, UploadCloud, Check, Calendar, User, Building
} from 'lucide-vue-next'


// Usuario Autenticado
const currentUser = ref<any>(null)

// Estados reactivos
const posts = ref<Post[]>([])
const valueTags = ref<PostTagCatalog[]>([])
const emotionTags = ref<PostTagCatalog[]>([])
const studentsList = ref<Student[]>([])
const schoolsList = ref<School[]>([]) // Catálogo de escuelas

const loading = ref<boolean>(false)
const search = ref<string>('')
const dateFilter = ref<string>('')
const showModal = ref<boolean>(false)
const isEditing = ref<boolean>(false)
const submitting = ref<boolean>(false)

// Estados para los Inputs de búsqueda e inserción personalizada
const valueQuery = ref<string>('')
const emotionQuery = ref<string>('')
const selectedValueId = ref<number | null>(null)
const selectedEmotionId = ref<number | null>(null)
const showValueDropdown = ref<boolean>(false)
const showEmotionDropdown = ref<boolean>(false)

// Manejo de Multimedia / Imágenes
const selectedFiles = ref<File[]>([])
const imagePreviews = ref<string[]>([])
const existingGalleryImages = ref<any[]>([])

// Formulario reactivo
const form = ref({
  id: null as number | null,
  school_id: '' as number | string,
  title: '',
  body: '',
  gallery_id: '' as number | string | null,
  student_ids: [] as number[]
})

const selectedStudentId = ref<number | string>('')

// Computed para determinar si el usuario es Admin Global / Empresa (sin escuela fija)
const isGlobalAdmin = computed(() => {
  return !currentUser.value?.school_id
})

onMounted(() => {
  fetchCurrentUser()
  fetchPosts()
  fetchCatalogs()
})

async function fetchCurrentUser() {
  const { data } = await useApi('me').get().json<{ data: any }>()
  if (data.value?.data) {
    currentUser.value = data.value.data
  }
}

async function fetchPosts() {
  loading.value = true
  try {
    const { data } = await useApi('publications').get().json<{ data: Post[] }>()
    if (data.value?.data) {
      posts.value = data.value.data
    }
  } finally {
    loading.value = false
  }
}

async function fetchCatalogs() {
  const { data: schoolsData } =await useApi('schools').get().json<{ data: School[] }>()
  if (schoolsData.value?.data) {
    schoolsList.value = schoolsData.value.data
  }

  const { data: tagsData } = await useApi('post-tags-catalog').get().json<{ data: PostTagCatalog[] }>()
  if (tagsData.value?.data) {
    const tags = tagsData.value.data
    valueTags.value = tags.filter(t => t.type === 'value')
    emotionTags.value = tags.filter(t => t.type === 'emotion')
  }

  const { data: studentsData } = await useApi('students').get().json<{ data: Student[] }>()
  if (studentsData.value?.data) {
    studentsList.value = studentsData.value.data
  }
}

// Buscador avanzado y filtro por fecha
const filteredPosts = computed(() => {
  return posts.value.filter(p => {
    if (dateFilter.value) {
      if (!p.created_at || !p.created_at.startsWith(dateFilter.value)) {
        return false
      }
    }

    if (search.value.trim()) {
      const query = search.value.toLowerCase()
      const titleMatch = p.title?.toLowerCase().includes(query) ?? false
      const bodyMatch = p.body?.toLowerCase().includes(query) ?? false
      const authorMatch = p.author?.name?.toLowerCase().includes(query) ?? false

      // Obtener el nombre del tag ya sea string o un objeto
      const valueName = typeof p.value_tag === 'string'
          ? p.value_tag
          : (p.value_tag?.name ?? '')

      const emotionName = typeof p.emotion_tag === 'string'
          ? p.emotion_tag
          : (p.emotion_tag?.name ?? '')

      const valueMatch = valueName.toLowerCase().includes(query)
      const emotionMatch = emotionName.toLowerCase().includes(query)

      return titleMatch || bodyMatch || authorMatch || valueMatch || emotionMatch
    }

    return true
  })
})

const filteredValueOptions = computed(() => {
  if (!valueQuery.value.trim()) return valueTags.value
  const q = valueQuery.value.toLowerCase()
  return valueTags.value.filter(tag => tag.name.toLowerCase().includes(q))
})

const filteredEmotionOptions = computed(() => {
  if (!emotionQuery.value.trim()) return emotionTags.value
  const q = emotionQuery.value.toLowerCase()
  return emotionTags.value.filter(tag => tag.name.toLowerCase().includes(q))
})

function selectValueTag(tag: PostTagCatalog) {
  selectedValueId.value = tag.id
  valueQuery.value = tag.name
  showValueDropdown.value = false
}

function selectEmotionTag(tag: PostTagCatalog) {
  selectedEmotionId.value = tag.id
  emotionQuery.value = tag.name
  showEmotionDropdown.value = false
}

function handleValueInput() {
  selectedValueId.value = null
  showValueDropdown.value = true
}

function handleEmotionInput() {
  selectedEmotionId.value = null
  showEmotionDropdown.value = true
}

function handleFileSelect(event: Event) {
  const input = event.target as HTMLInputElement
  if (!input.files) return

  const files = Array.from(input.files)
  files.forEach(file => {
    selectedFiles.value.push(file)
    imagePreviews.value.push(URL.createObjectURL(file))
  })
}

function handleDrop(event: DragEvent) {
  if (!event.dataTransfer?.files) return
  const files = Array.from(event.dataTransfer.files)
  files.forEach(file => {
    if (file.type.startsWith('image/')) {
      selectedFiles.value.push(file)
      imagePreviews.value.push(URL.createObjectURL(file))
    }
  })
}

function removeImage(index: number) {
  URL.revokeObjectURL(imagePreviews.value[index])
  selectedFiles.value.splice(index, 1)
  imagePreviews.value.splice(index, 1)
}

function resetForm() {
  form.value = {
    id: null,
    school_id: currentUser.value?.school_id || '',
    title: '',
    body: '',
    gallery_id: null,
    student_ids: []
  }
  valueQuery.value = ''
  emotionQuery.value = ''
  selectedValueId.value = null
  selectedEmotionId.value = null
  showValueDropdown.value = false
  showEmotionDropdown.value = false

  selectedFiles.value = []
  imagePreviews.value.forEach(url => URL.revokeObjectURL(url))
  imagePreviews.value = []
  existingGalleryImages.value = []
}

function openCreateModal() {
  if (!canCreate.value) return

  isEditing.value = false
  resetForm()
  showModal.value = true
}

function openEditModal(item: Post) {
  if (!canEdit.value) return

  isEditing.value = true
  resetForm()

  form.value = {
    id: item.id,
    school_id: item.school_id || currentUser.value?.school_id || '',
    title: item.title,
    body: item.body,
    gallery_id: item.gallery?.id || null,
    student_ids: item.tagged_students ? item.tagged_students.map(s => s.id) : []
  }

  if (item.value_tag) {
    if (typeof item.value_tag === 'string') {
      const valStr = item.value_tag as unknown as string
      valueQuery.value = valStr
      const found = valueTags.value.find(t => t.name.toLowerCase() === valStr.toLowerCase())
      if (found) selectedValueId.value = found.id
    } else if (typeof item.value_tag === 'object') {
      selectedValueId.value = item.value_tag.id
      valueQuery.value = item.value_tag.name
    }
  }

  if (item.emotion_tag) {
    if (typeof item.emotion_tag === 'string') {
      const emoStr = item.emotion_tag as unknown as string
      emotionQuery.value = emoStr
      const found = emotionTags.value.find(t => t.name.toLowerCase() === emoStr.toLowerCase())
      if (found) selectedEmotionId.value = found.id
    } else if (typeof item.emotion_tag === 'object') {
      selectedEmotionId.value = item.emotion_tag.id
      emotionQuery.value = item.emotion_tag.name
    }
  }

  if (item.gallery) {
    const rawItems = item.gallery.items || []

    existingGalleryImages.value = rawItems.map((img: any) => {
      const path = typeof img === 'string'
          ? img
          : (img.file_url || img.url || img.file_path || img.path || img.file_name)

      if (!path) return null
      if (path.startsWith('http://') || path.startsWith('https://')) {
        return path
      }

      const cleanPath = path.replace(/^\/?(storage\/)?/, '')

      return `http://localhost:8000/storage/${cleanPath}`
    }).filter(Boolean)
  }

  showModal.value = true
}

function closeModal() {
  showModal.value = false
  resetForm()
}

function addStudentTag() {
  if (!selectedStudentId.value) return
  const id = Number(selectedStudentId.value)
  if (!form.value.student_ids.includes(id)) {
    form.value.student_ids.push(id)
  }
  selectedStudentId.value = ''
}

function removeStudentTag(studentId: number) {
  form.value.student_ids = form.value.student_ids.filter(id => id !== studentId)
}

function getStudentName(id: number): string {
  const st = studentsList.value.find(s => s.id === id)
  return st ? `${st.name} ${st.lastname}` : `ID: ${id}`
}

async function resolveTagId(
    query: string,
    selectedId: number | null,
    type: 'value' | 'emotion'
): Promise<number | null> {
  const trimmed = query.trim()
  if (!trimmed) return null

  if (selectedId) return selectedId

  const catalogList = type === 'value' ? valueTags.value : emotionTags.value
  const existing = catalogList.find(t => t.name.toLowerCase() === trimmed.toLowerCase())

  if (existing) {
    return existing.id
  }

  const { data, error } = await useApi('post-tags-catalog').post({
    name: trimmed,
    type: type
  }).json<{ data: PostTagCatalog }>()

  if (!error.value && data.value?.data) {
    const newTag = data.value.data
    if (type === 'value') {
      valueTags.value.push(newTag)
    } else {
      emotionTags.value.push(newTag)
    }
    return newTag.id
  }

  return null
}

async function handleSubmit() {
  if (!form.value.title || !form.value.body) return
  if (isGlobalAdmin.value && !form.value.school_id) return // Validar selección de escuela si es Admin Global

  submitting.value = true

  try {
    const finalValueTagId = await resolveTagId(valueQuery.value, selectedValueId.value, 'value')
    const finalEmotionTagId = await resolveTagId(emotionQuery.value, selectedEmotionId.value, 'emotion')

    const formData = new FormData()
    formData.append('title', form.value.title)
    formData.append('body', form.value.body)

    // Se adjunta school_id al payload
    if (form.value.school_id) {
      formData.append('school_id', String(form.value.school_id))
    }

    if (finalValueTagId) formData.append('value_tag_id', String(finalValueTagId))
    if (finalEmotionTagId) formData.append('emotion_tag_id', String(finalEmotionTagId))

    form.value.student_ids.forEach(id => {
      formData.append('student_ids[]', String(id))
    })

    selectedFiles.value.forEach(file => {
      formData.append('media[]', file)
    })

    let apiCall
    if (isEditing.value) {
      formData.append('_method', 'PUT')
      apiCall = useApi(`publications/${form.value.id}`).post(formData).json()
    } else {
      apiCall = useApi('publications').post(formData).json()
    }

    const { response, error } = await apiCall

    if (!error.value && response.value?.ok) {
      closeModal()
      await fetchPosts()
    }
  } finally {
    submitting.value = false
  }
}

function handleValueBlur() {
  setTimeout(() => {
    showValueDropdown.value = false
  }, 200)
}

function handleEmotionBlur() {
  setTimeout(() => {
    showEmotionDropdown.value = false
  }, 200)
}

// ── Control de Permisos (Módulo Publications) ─────────────────────────────
const currentModulePermission = computed(() => {
  const permissions = currentUser.value?.permissions
  if (!Array.isArray(permissions)) return null
  return permissions.find(p => p.module_name === 'posts')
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
        <p class="page-eyebrow">COMUNICACIÓN INSTITUCIONAL</p>
        <h1 class="page-title">Publicaciones y Valores</h1>
      </div>
      <button v-if="canCreate" class="btn-blue" @click="openCreateModal">
        <Plus :size="16" /> Nueva Publicación
      </button>
    </div>

    <!-- Barra de Herramientas -->
    <div class="list-toolbar">
      <div class="search-wrap">
        <Search class="search-con" :size="16" />
        <input
            v-model="search"
            type="text"
            class="field-input search-input"
            placeholder="Buscar por título, valor o emoción..."
        />
      </div>

      <div class="filter-date-wrap">
        <input
            v-model="dateFilter"
            type="date"
            class="field-input date-input"
        />
        <button v-if="dateFilter" class="clear-date-btn" @click="dateFilter = ''" title="Limpiar fecha">
          <X :size="14" />
        </button>
      </div>

      <span class="list-count">{{ filteredPosts.length }} publicación(es)</span>
    </div>

    <div class="cards-container-wrapper">
      <div v-if="loading" class="list-state">
        <Loader2 class="spin" :size="20" /> Cargando publicaciones...
      </div>

      <div v-else-if="filteredPosts.length === 0" class="list-state">
        No se encontraron publicaciones registradas.
      </div>

      <div v-else class="cards-grid">
        <PostCard
            v-for="item in filteredPosts"
            :key="item.id"
            :item="item"
            :can-edit="canEdit"
            :can-delete="canDelete"
            @edit="openEditModal"
        />
      </div>
    </div>

    <!-- Modal de Creación / Edición -->
    <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-card">
        <div class="modal-header">
          <div>
            <h2 class="modal-title">{{ isEditing ? 'Editar Publicación' : 'Nueva Publicación' }}</h2>
            <p class="modal-subtitle">Inspirando valores e involucrando a la comunidad escolar.</p>
          </div>
          <button type="button" class="icon-close" @click="closeModal">
            <X :size="18" />
          </button>
        </div>

        <div class="modal-body">
          <form id="postForm" @submit.prevent="handleSubmit" class="form-grid">

            <!-- Campo de Selección de Escuela (Únicamente visible si el usuario es Admin Global) -->
            <div v-if="isGlobalAdmin" class="field field--full">
              <label class="field-label">Plantel Escolar Destino <span class="req">*</span></label>
              <select v-model="form.school_id" class="field-input" required>
                <option value="" disabled>Seleccione la escuela para esta publicación...</option>
                <option v-for="sch in schoolsList" :key="sch.id" :value="sch.id">
                  {{ sch.name }}
                </option>
              </select>
            </div>

            <div class="field field--full">
              <label class="field-label">Título de la nota <span class="req">*</span></label>
              <input
                  v-model="form.title"
                  type="text"
                  class="field-input"
                  placeholder="Ej. Honestidad ante todo"
                  required
              />
            </div>

            <!-- Combobox Valor del Día -->
            <div class="field custom-combobox-container">
              <label class="field-label">Valor del día</label>
              <div class="combobox-wrap">
                <input
                    v-model="valueQuery"
                    type="text"
                    class="field-input"
                    placeholder="Escribe o busca un valor..."
                    @input="handleValueInput"
                    @focus="showValueDropdown = true"
                    @blur="handleValueBlur"
                />
                <div v-if="showValueDropdown" class="combobox-dropdown">
                  <div
                      v-for="tag in filteredValueOptions"
                      :key="tag.id"
                      class="combobox-item"
                      @mousedown="selectValueTag(tag)"
                  >
                    <span>{{ tag.name }}</span>
                    <Check v-if="selectedValueId === tag.id" :size="14" class="check-icon" />
                  </div>
                  <div v-if="filteredValueOptions.length === 0 && valueQuery.trim()" class="combobox-item combobox-item--new">
                    Se registrará como nuevo valor: "<strong>{{ valueQuery.trim() }}</strong>"
                  </div>
                </div>
              </div>
            </div>

            <!-- Combobox Emoción del Día -->
            <div class="field custom-combobox-container">
              <label class="field-label">El colegio se siente...</label>
              <div class="combobox-wrap">
                <input
                    v-model="emotionQuery"
                    type="text"
                    class="field-input"
                    placeholder="Escribe o busca una emoción..."
                    @input="handleEmotionInput"
                    @focus="showEmotionDropdown = true"
                    @blur="handleEmotionBlur"
                />
                <div v-if="showEmotionDropdown" class="combobox-dropdown">
                  <div
                      v-for="tag in filteredEmotionOptions"
                      :key="tag.id"
                      class="combobox-item"
                      @mousedown="selectEmotionTag(tag)"
                  >
                    <span>{{ tag.name }}</span>
                    <Check v-if="selectedEmotionId === tag.id" :size="14" class="check-icon" />
                  </div>
                  <div v-if="filteredEmotionOptions.length === 0 && emotionQuery.trim()" class="combobox-item combobox-item--new">
                    Se registrará como nueva emoción: "<strong>{{ emotionQuery.trim() }}</strong>"
                  </div>
                </div>
              </div>
            </div>

            <div class="field field--full">
              <label class="field-label">Cuerpo de la publicación <span class="req">*</span></label>
              <textarea
                  v-model="form.body"
                  rows="4"
                  class="field-input"
                  style="height: auto; padding: 10px 14px;"
                  placeholder="Describe el acto o mensaje que inspira a la comunidad..."
                  required
              ></textarea>
            </div>

            <!-- Apartado para Multimedia / Imágenes -->
            <div class="field field--full">
              <label class="field-label">Multimedia Adjunta</label>
              <div
                  class="upload-dropzone"
                  @dragover.prevent
                  @drop.prevent="handleDrop"
              >
                <input
                    type="file"
                    id="multimedia"
                    multiple
                    accept="image/*"
                    class="file-input-hidden"
                    @change="handleFileSelect"
                />
                <label for="multimedia" class="dropzone-label">
                  <UploadCloud :size="28" class="upload-icon" />
                  <span>Arrastra imágenes aquí o <strong class="text-link">selecciona archivos</strong></span>
                  <span class="upload-hint">Soporta PNG, JPG, WEBP hasta 5MB</span>
                </label>
              </div>

              <div v-if="imagePreviews.length > 0 || existingGalleryImages.length > 0" class="image-preview-grid">
                <div v-for="(imgUrl, idx) in existingGalleryImages" :key="'ex-' + idx" class="preview-item">
                  <img :src="imgUrl" alt="Multimedia existente" class="preview-img" />
                  <span class="existing-tag-badge">Actual</span>
                </div>
                <div v-for="(preview, index) in imagePreviews" :key="'new-' + index" class="preview-item">
                  <img :src="preview" alt="Vista previa nueva" class="preview-img" />
                  <button type="button" class="btn-remove-img" @click="removeImage(index)">
                    <X :size="12" />
                  </button>
                </div>
              </div>
              <div v-else class="empty-notice">
                <ImageIcon :size="15" /> No hay archivos multimedia adjuntos en esta publicación.
              </div>
            </div>

            <!-- Apartado de Alumnos Involucrados -->
            <div class="field field--full">
              <label class="field-label">Alumnos involucrados</label>
              <div class="select-add-group">
                <select v-model="selectedStudentId" class="field-input select-flex">
                  <option value="">Buscar o seleccionar alumno...</option>
                  <option v-for="st in studentsList" :key="st.id" :value="st.id">
                    {{ st.name }} {{ st.lastname }}
                  </option>
                </select>
                <button
                    type="button"
                    class="btn-add-teacher"
                    :disabled="!selectedStudentId"
                    @click="addStudentTag"
                >
                  <Plus :size="14" /> Agregar
                </button>
              </div>

              <div v-if="form.student_ids.length > 0" class="selected-teachers-tags">
                <span v-for="stId in form.student_ids" :key="stId" class="teacher-tag">
                  {{ getStudentName(stId) }}

                  <button type="button" class="btn-remove-tag" @click="removeStudentTag(stId)">
                  <X :size="12" />
                  </button>
                </span>
              </div>
              <div v-else class="empty-notice">
                <Users :size="15" /> No se enlazaron estudiantes a esta publicación.
              </div>
            </div>
          </form>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn-edit-card" @click="closeModal">Cancelar</button>
          <button
              type="submit"
              form="postForm"
              class="btn-blue"
              :disabled="submitting || (isGlobalAdmin && !form.school_id)"
          >
            <Loader2 v-if="submitting" class="spin" :size="16" />
            <span>{{ isEditing ? 'Guardar Cambios' : 'Publicar' }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Estilos adicionales para los mensajes de campos vacíos e iconos */
.empty-notice {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #94a3b8;
  background: #f8fafc;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px dashed #cbd5e1;
  margin-top: 6px;
}

.existing-tag-badge {
  position: absolute;
  bottom: 2px;
  left: 2px;
  background: rgba(37, 99, 235, 0.85);
  color: #fff;
  font-size: 9px;
  padding: 1px 4px;
  border-radius: 4px;
}

.filter-date-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.calendar-icon {
  position: absolute;
  left: 12px;
  color: #64748B;
  pointer-events: none;
}

.date-input {
  padding-left: 36px;
  padding-right: 28px;
  width: 170px;
}

.clear-date-btn {
  position: absolute;
  right: 8px;
  background: transparent;
  border: none;
  color: #64748B;
  cursor: pointer;
  display: flex;
  align-items: center;
}

.clear-date-btn:hover {
  color: #EF4444;
}

/* Estilos del Combobox con búsqueda */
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

/* Estilos para el Apartado de Multimedia */
.upload-dropzone {
  border: 2px dashed #D8E2ED;
  border-radius: 10px;
  background-color: #F4F7FA;
  padding: 1.25rem 1rem;
  text-align: center;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.upload-dropzone:hover {
  border-color: #2563EB;
  background-color: #EEF2F8;
}

.file-input-hidden {
  display: none;
}

.dropzone-label {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  color: #4A6FA5;
  font-size: 13px;
}

.upload-icon {
  color: #2563EB;
  margin-bottom: 2px;
}

.text-link {
  color: #2563EB;
  text-decoration: underline;
}

.upload-hint {
  font-size: 11px;
  color: #A8BDD8;
}

.image-preview-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 10px;
}

.preview-item {
  position: relative;
  width: 72px;
  height: 72px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #D8E2ED;
}

.preview-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.btn-remove-img {
  position: absolute;
  top: 4px;
  right: 4px;
  background: rgba(239, 68, 68, 0.9);
  color: #fff;
  border: none;
  border-radius: 50%;
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.2s;
}

.btn-remove-img:hover {
  background: #DC2626;
}

/* Estilos Generales Existentes */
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

.icon-close {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  cursor: pointer;
  border: none;
  color: #64748B;
  background: transparent;
  transition: background .18s, color .18s;
}

.icon-close:hover {
  background: #FEE2E2;
  color: #EF4444;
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

.list-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 1rem;
  gap: 9px;
  flex-wrap: wrap;
}

.search-wrap {
  position: relative;
  width: 280px;
  flex: 1;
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

.list-count {
  font-size: 12px;
  color: #64748B;
  white-space: nowrap;
}

.list-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 3rem 1rem;
  border: 1px dashed #D8E2ED;
  border-radius: 12px;
  color: #64748B;
  font-size: 14px;
}

.spin {
  animation: spin .8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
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
  border: 1px solid #D8E2ED;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.15);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-header {
  padding: 1.5rem;
  border-bottom: 1px solid #D8E2ED;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.modal-title {
  margin: 0;
  font-size: 1.3rem;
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
  gap: 12px;
  background: #F8FAFC;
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
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.btn-blue:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.48);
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