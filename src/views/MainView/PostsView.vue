<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useApi } from '@/composables/useApi'
import type { Post } from '@/types/types'
import {
  Search, Loader2, X, Download, Calendar, User, Tag, Heart, Users, Film, ChevronLeft, ChevronRight
} from 'lucide-vue-next'

// Estado
const posts = ref<Post[]>([])
const loading = ref<boolean>(false)
const search = ref<string>('')
const dateFilter = ref<string>('')

// Estado para el Lightbox (Galeria Completa)
const lightboxState = ref<{
  items: string[]
  currentIndex: number
} | null>(null)

onMounted(() => {
  fetchPosts()
})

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

// Filtro de publicaciones por título, autor, tags y fecha
const filteredPosts = computed(() => {
  return posts.value.filter(p => {
    if (dateFilter.value && (!p.created_at || !p.created_at.startsWith(dateFilter.value))) {
      return false
    }

    if (search.value.trim()) {
      const query = search.value.toLowerCase()
      const titleMatch = p.title?.toLowerCase().includes(query) ?? false
      const bodyMatch = p.body?.toLowerCase().includes(query) ?? false
      const authorMatch = p.author?.name?.toLowerCase().includes(query) ?? false

      const valueName = typeof p.value_tag === 'string' ? p.value_tag : (p.value_tag?.name ?? '')
      const emotionName = typeof p.emotion_tag === 'string' ? p.emotion_tag : (p.emotion_tag?.name ?? '')

      const valueMatch = valueName.toLowerCase().includes(query)
      const emotionMatch = emotionName.toLowerCase().includes(query)

      return titleMatch || bodyMatch || authorMatch || valueMatch || emotionMatch
    }

    return true
  })
})

// Normalizar la lista de elementos multimedia de la galería
function getGalleryItems(post: Post): string[] {
  if (!post.gallery || !post.gallery.items) return []

  return post.gallery.items.map((item: any) => {
    const path = typeof item === 'string'
        ? item
        : (item.file_url || item.url || item.file_path || item.path || item.file_name)

    if (!path) return ''
    if (path.startsWith('http://') || path.startsWith('https://')) return path

    const cleanPath = path.replace(/^\/?(storage\/)?/, '')
    return `http://localhost:8000/storage/${cleanPath}`
  }).filter(Boolean)
}

// Detectar si el recurso multimedia es un video
function isVideo(url: string): boolean {
  return /\.(mp4|webm|ogg|mov)$/i.test(url)
}

// Formatear la fecha a un formato legible en español
function formatDate(isoString?: string): string {
  if (!isoString) return ''
  const date = new Date(isoString)
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(date)
}

// Funciones del Lightbox
function openLightbox(items: string[], index: number = 0) {
  lightboxState.value = {
    items,
    currentIndex: index
  }
}

function closeLightbox() {
  lightboxState.value = null
}

function nextMedia() {
  if (!lightboxState.value) return
  if (lightboxState.value.currentIndex < lightboxState.value.items.length - 1) {
    lightboxState.value.currentIndex++
  } else {
    lightboxState.value.currentIndex = 0 // Bucle al inicio
  }
}

function prevMedia() {
  if (!lightboxState.value) return
  if (lightboxState.value.currentIndex > 0) {
    lightboxState.value.currentIndex--
  } else {
    lightboxState.value.currentIndex = lightboxState.value.items.length - 1 // Bucle al final
  }
}

// Descargar archivo multimedia de forma individual
async function downloadMedia(fileUrl: string, filename?: string) {
  try {
    const response = await fetch(fileUrl, {
      method: 'GET',
      mode: 'cors',
    })

    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)

    const blob = await response.blob()
    const blobUrl = window.URL.createObjectURL(blob)

    const a = document.createElement('a')
    a.href = blobUrl

    // Obtener nombre del archivo de la URL o usar el predeterminado
    const defaultName = fileUrl.split('/').pop() || 'multimedia-file'
    a.download = filename || defaultName

    document.body.appendChild(a)
    a.click()

    // Limpieza de memoria
    setTimeout(() => {
      window.URL.revokeObjectURL(blobUrl)
      document.body.removeChild(a)
    }, 100)
  } catch (error) {
    console.warn('Error al descargar vía Blob (posible problema de CORS). Forzando descarga en pestaña:', error)

    // Fallback: Si falla el Fetch por CORS, abre el archivo en una ventana nueva o usa asignación directa
    const a = document.createElement('a')
    a.href = fileUrl
    a.target = '_blank'
    a.download = filename || fileUrl.split('/').pop() || 'multimedia-file'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }
}
</script>

<template>
  <div class="posts-feed-page">
    <!-- Encabezado -->
    <div class="page-header">
      <div>
        <p class="page-eyebrow">COMUNICACIÓN INSTITUCIONAL</p>
        <h1 class="page-title">Muro de Publicaciones</h1>
      </div>
    </div>

    <!-- Barra de Búsqueda y Filtros -->
    <div class="list-toolbar">
      <div class="search-wrap">
        <Search class="search-icon" :size="16" />
        <input
            v-model="search"
            type="text"
            class="field-input search-input"
            placeholder="Buscar publicaciones por tema, valor o autor..."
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

    <!-- Feed de Publicaciones -->
    <div class="cards-container-wrapper">
      <div v-if="loading" class="list-state">
        <Loader2 class="spin" :size="20" /> Cargando publicaciones...
      </div>

      <div v-else-if="filteredPosts.length === 0" class="list-state">
        No hay publicaciones para mostrar.
      </div>

      <div v-else class="feed-grid">
        <article v-for="post in filteredPosts" :key="post.id" class="post-card">

          <!-- Encabezado de la Publicación -->
          <header class="post-card-header">
            <div class="author-avatar">
              <User :size="20" class="avatar-icon" />
            </div>
            <div class="author-info">
              <h3 class="author-name">{{ post.author?.name || 'Comunidad Escolar' }}</h3>
              <p class="author-title" v-if="post.author?.title">{{ post.author.title }}</p>
              <span class="post-date">
                <Calendar :size="12" /> {{ formatDate(post.created_at) }}
              </span>
            </div>

            <!-- Etiquetas de Valor y Emoción -->
            <div class="post-tags-container">
              <span v-if="post.value_tag" class="tag-badge value-badge">
                <Tag :size="12" /> {{ typeof post.value_tag === 'string' ? post.value_tag : post.value_tag.name }}
              </span>
              <span v-if="post.emotion_tag" class="tag-badge emotion-badge">
                <Heart :size="12" /> {{ typeof post.emotion_tag === 'string' ? post.emotion_tag : post.emotion_tag.name }}
              </span>
            </div>
          </header>

          <!-- Contenido del Post -->
          <div class="post-content">
            <h2 class="post-title">{{ post.title }}</h2>
            <p class="post-body">{{ post.body }}</p>
          </div>

          <!-- Galería Multimedia (Layout FB / WhatsApp) -->
          <div v-if="getGalleryItems(post).length > 0" class="post-gallery-wrapper">
            <div
                class="media-grid"
                :class="{
                'layout-single': getGalleryItems(post).length === 1,
                'layout-double': getGalleryItems(post).length >= 2
              }"
            >
              <!-- Recuadro 1: Primera imagen o video -->
              <div class="media-box primary-box">
                <template v-if="isVideo(getGalleryItems(post)[0])">
                  <video :src="getGalleryItems(post)[0]" controls class="media-element"></video>
                </template>
                <template v-else>
                  <img
                      :src="getGalleryItems(post)[0]"
                      alt="Multimedia"
                      class="media-element"
                      @click="openLightbox(getGalleryItems(post), 0)"
                  />
                </template>

                <button
                    class="btn-download-media"
                    title="Descargar archivo"
                    @click.stop="downloadMedia(getGalleryItems(post)[0])"
                >
                  <Download :size="15" />
                </button>
              </div>

              <!-- Recuadro 2: Segunda imagen/video o recuadro con la insignia +N -->
              <div v-if="getGalleryItems(post).length >= 2" class="media-box secondary-box">
                <template v-if="isVideo(getGalleryItems(post)[1])">
                  <video :src="getGalleryItems(post)[1]" controls class="media-element"></video>
                </template>
                <template v-else>
                  <img
                      :src="getGalleryItems(post)[1]"
                      alt="Multimedia"
                      class="media-element"
                      @click="openLightbox(getGalleryItems(post), 1)"
                  />
                </template>

                <div
                    v-if="getGalleryItems(post).length > 2"
                    class="more-overlay"
                    @click="openLightbox(getGalleryItems(post), 1)"
                >
                  <span class="more-count">+{{ getGalleryItems(post).length - 1 }}</span>
                </div>

                <button
                    class="btn-download-media"
                    title="Descargar archivo"
                    @click.stop="downloadMedia(getGalleryItems(post)[1])"
                >
                  <Download :size="15" />
                </button>
              </div>
            </div>
          </div>

          <!-- Alumnos Mencionados / Involucrados -->
          <footer v-if="post.tagged_students && post.tagged_students.length > 0" class="post-card-footer">
            <div class="tagged-students">
              <Users :size="14" class="tagged-icon" />
              <span class="tagged-label">Alumnos involucrados:</span>
              <div class="students-chips">
                <span
                    v-for="student in post.tagged_students"
                    :key="student.id"
                    class="student-chip"
                >
                  {{ student.name }} {{ student.lastname }}
                </span>
              </div>
            </div>
          </footer>

        </article>
      </div>
    </div>

    <!-- Modal Visor / Lightbox que muestra TODAS las imágenes del post -->
    <div v-if="lightboxState" class="modal-overlay" @click.self="closeLightbox">
      <div class="lightbox-card">
        <button class="icon-close-lightbox" @click="closeLightbox">
          <X :size="24" />
        </button>

        <!-- Botón Anterior -->
        <button v-if="lightboxState.items.length > 1" class="lightbox-nav-btn prev-btn" @click="prevMedia">
          <ChevronLeft :size="28" />
        </button>

        <!-- Elemento activo (Imagen o Video) -->
        <div class="lightbox-content-box">
          <template v-if="isVideo(lightboxState.items[lightboxState.currentIndex])">
            <video :src="lightboxState.items[lightboxState.currentIndex]" controls autoplay class="lightbox-media"></video>
          </template>
          <template v-else>
            <img :src="lightboxState.items[lightboxState.currentIndex]" class="lightbox-media" alt="Vista previa" />
          </template>
        </div>

        <!-- Botón Siguiente -->
        <button v-if="lightboxState.items.length > 1" class="lightbox-nav-btn next-btn" @click="nextMedia">
          <ChevronRight :size="28" />
        </button>

        <!-- Footer con contador y descarga -->
        <div class="lightbox-footer">
          <span v-if="lightboxState.items.length > 1" class="lightbox-counter">
            {{ lightboxState.currentIndex + 1 }} / {{ lightboxState.items.length }}
          </span>
          <button class="btn-blue download-lightbox-btn" @click="downloadMedia(lightboxState.items[lightboxState.currentIndex])">
            <Download :size="16" /> Descargar este archivo
          </button>
        </div>
      </div>
    </div>

  </div>
</template>

<style scoped>
.posts-feed-page {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding-bottom: 2rem;
}

.page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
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
  gap: 12px;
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
}

.search-input {
  padding-left: 36px;
}

.filter-date-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.date-input {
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
}

.list-count {
  font-size: 12px;
  color: #64748B;
}

/* Feed Wrapper */
.cards-container-wrapper {
  width: 100%;
  margin: 0 auto;
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 16px;
  padding: 1.5rem;
}

.feed-grid {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  width: 70%;
  margin: 0 auto;
}

/* Tarjeta de Publicación */
.post-card {
  background: #FFFFFF;
  border: 1px solid #D8E2ED;
  border-radius: 12px;
  padding: 1.25rem;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.03);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.post-card-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.author-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #EEF2F8;
  color: #2563EB;
  display: flex;
  align-items: center;
  justify-content: center;
}

.author-info {
  display: flex;
  flex-direction: column;
  flex: 1;
}

.author-name {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: #0C1E3D;
}

.author-title {
  margin: 0;
  font-size: 11px;
  color: #64748B;
}

.post-date {
  font-size: 11px;
  color: #94A3B8;
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
}

.post-tags-container {
  display: flex;
  gap: 6px;
}

.tag-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  padding: 4px 8px;
  border-radius: 6px;
}

.value-badge {
  background: #EFF6FF;
  color: #2563EB;
}

.emotion-badge {
  background: #FEF2F2;
  color: #EF4444;
}

.post-title {
  margin: 0 0 6px;
  font-size: 1.1rem;
  font-weight: 700;
  color: #0C1E3D;
}

.post-body {
  margin: 0;
  font-size: 13.5px;
  color: #334155;
  line-height: 1.5;
  white-space: pre-line;
}

/* Galería tipo Facebook / WhatsApp */
.post-gallery-wrapper {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.media-grid {
  display: grid;
  gap: 6px;
  width: 100%;
  border-radius: 10px;
  overflow: hidden;
}

.layout-single {
  grid-template-columns: 1fr;
}

.layout-double {
  grid-template-columns: repeat(2, 1fr);
}

.media-box {
  position: relative;
  height: 200px;
  background: #000;
  border-radius: 8px;
  overflow: hidden;
}

.media-element {
  width: 100%;
  height: 100%;
  object-fit: cover;
  cursor: pointer;
  display: block;
}

/* Overlay para recuadro +1 / +N */
.more-overlay {
  position: absolute;
  inset: 0;
  background: rgba(12, 30, 61, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  backdrop-filter: blur(2px);
  transition: background 0.2s ease;
}

.more-overlay:hover {
  background: rgba(12, 30, 61, 0.75);
}

.more-count {
  color: #FFFFFF;
  font-size: 2rem;
  font-weight: 800;
}

/* Botón flotante para descargar multimedia individual */
.btn-download-media {
  position: absolute;
  top: 8px;
  right: 8px;
  background: rgba(15, 23, 42, 0.75);
  color: #FFF;
  border: none;
  border-radius: 6px;
  padding: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;
  z-index: 10;
}

.btn-download-media:hover {
  background: #2563EB;
}

/* Enlaces de descarga para archivos > 2 */
.extra-downloads-list {
  background: #F8FAFC;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid #E2E8F0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.extra-downloads-title {
  font-size: 11px;
  font-weight: 600;
  color: #64748B;
}

.extra-files-flex {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.btn-extra-download {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  padding: 4px 8px;
  border-radius: 4px;
  background: #FFFFFF;
  border: 1px solid #CBD5E1;
  color: #0C1E3D;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-extra-download:hover {
  border-color: #2563EB;
  color: #2563EB;
}

/* Footer & Estudiantes etiquetados */
.post-card-footer {
  border-top: 1px solid #F1F5F9;
  padding-top: 10px;
}

.tagged-students {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.tagged-icon {
  color: #64748B;
}

.tagged-label {
  font-size: 12px;
  color: #64748B;
  font-weight: 500;
}

.students-chips {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}

.student-chip {
  background: #F1F5F9;
  color: #0C1E3D;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 12px;
  border: 1px solid #E2E8F0;
}

/* Estados de carga */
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

/* Modal Lightbox con Navegación */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.85);
  backdrop-filter: blur(6px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.lightbox-card {
  position: relative;
  width: 100%;
  max-width: 900px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.lightbox-content-box {
  max-width: 100%;
  max-height: 75vh;
  display: flex;
  justify-content: center;
  align-items: center;
}

.lightbox-media {
  max-width: 100%;
  max-height: 75vh;
  object-fit: contain;
  border-radius: 8px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
}

.icon-close-lightbox {
  position: absolute;
  top: -45px;
  right: 0;
  background: transparent;
  border: none;
  color: #FFF;
  cursor: pointer;
  transition: transform 0.15s ease;
}

.icon-close-lightbox:hover {
  transform: scale(1.1);
}

.lightbox-nav-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: #FFF;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.2s ease;
  z-index: 20;
}

.lightbox-nav-btn:hover {
  background: rgba(37, 99, 235, 0.8);
}

.prev-btn {
  left: -20px;
}

.next-btn {
  right: -20px;
}

.lightbox-footer {
  display: flex;
  align-items: center;
  gap: 16px;
}

.lightbox-counter {
  color: rgba(255, 255, 255, 0.8);
  font-size: 13px;
  font-weight: 600;
}

.btn-blue {
  height: 38px;
  padding: 0 16px;
  background-color: #2563EB;
  color: #FFFFFF;
  border-radius: 8px;
  border: none;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: background-color 0.2s ease;
}

.btn-blue:hover {
  background-color: #1D4ED8;
}
</style>