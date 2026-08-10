<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useApi } from '@/composables/useApi'
import {
  Search,
  Loader2,
  X,
  Heart,
  Download,
  Play,
  Image as ImageIcon,
  Sparkles,
  Film
} from 'lucide-vue-next'
import {Gallery, GalleryItems} from "@/types/types";

// ── Estados Reactivos ────────────────────────────────────────────────────
const galleries = ref<Gallery[]>([])
const loading = ref<boolean>(false)
const activeTag = ref<string>('Todos')
const searchQuery = ref<string>('')
const selectedMediaModal = ref<{ items: GalleryItems[]; currentIndex: number; title: string } | null>(null)

// ── Peticiones API ──────────────────────────────────────────────────────
async function fetchGalleries() {
  loading.value = true
  try {
    const { data } = await useApi('galleries').get().json<{ data: Gallery[] }>()
    if (data.value?.data) {
      galleries.value = data.value.data
    } else if (Array.isArray(data.value)) {
      galleries.value = data.value as unknown as Gallery[]
    }
  } finally {
    loading.value = false
  }
}

// tags/etiquetas/emociones únicas de la respuesta
const availableTags = computed(() => {
  const tagsSet = new Set<string>()
  tagsSet.add('Todos')

  galleries.value.forEach((gallery) => {
    if (gallery.emotion_tag?.name) {
      tagsSet.add(gallery.emotion_tag.name)
    }
    if (gallery.value_tag?.name) {
      tagsSet.add(gallery.value_tag.name)
    }
    if (gallery.category_tag) {
      tagsSet.add(gallery.category_tag)
    }
  })

  return Array.from(tagsSet)
})

// Filtrado de galerías por etiqueta y buscador
const filteredGalleries = computed(() => {
  return galleries.value.filter((gallery) => {
    // Validamos contra 'items' que es lo que devuelve Laravel
    const hasItems = Array.isArray(gallery.items) && gallery.items.length > 0

    const matchesTag =
        activeTag.value === 'Todos' ||
        gallery.emotion_tag?.name === activeTag.value ||
        gallery.value_tag?.name === activeTag.value ||
        gallery.category_tag === activeTag.value

    const matchesSearch =
        gallery.title.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
        (gallery.emotion_tag && gallery.emotion_tag.name.toLowerCase().includes(searchQuery.value.toLowerCase())) ||
        (gallery.value_tag && gallery.value_tag.name.toLowerCase().includes(searchQuery.value.toLowerCase()))

    return hasItems && matchesTag && matchesSearch
  })
})

// ── Acciones de Usuario ──────────────────────────────────────────────────
async function toggleLike(gallery: Gallery) {
  const previousState = gallery.is_liked_by_user
  const previousCount = gallery.likes_count

  gallery.is_liked_by_user = !gallery.is_liked_by_user
  gallery.likes_count += gallery.is_liked_by_user ? 1 : -1

  const { error } = await useApi(`galleries/${gallery.id}/like`).post().json()

  if (error.value) {
    gallery.is_liked_by_user = previousState
    gallery.likes_count = previousCount
  }
}

function downloadFile(url: string, filename: string) {
  const link = document.createElement('a')
  link.href = url
  link.download = filename || 'recurso-galeria'
  link.target = '_blank'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

function openViewer(items: GalleryItems[], index: number, title: string) {
  selectedMediaModal.value = { items, currentIndex: index, title }
}

function closeViewer() {
  selectedMediaModal.value = null
}

function nextMedia() {
  if (selectedMediaModal.value) {
    const total = selectedMediaModal.value.items.length
    selectedMediaModal.value.currentIndex = (selectedMediaModal.value.currentIndex + 1) % total
  }
}

function prevMedia() {
  if (selectedMediaModal.value) {
    const total = selectedMediaModal.value.items.length
    selectedMediaModal.value.currentIndex = (selectedMediaModal.value.currentIndex - 1 + total) % total
  }
}

onMounted(() => {
  fetchGalleries()
})
</script>

<template>
  <div class="students-page">
    <!-- Encabezado Estilo Sistema -->
    <div class="page-header">
      <div>
        <p class="page-eyebrow">ACADEMIA Y COMUNIDAD</p>
        <h1 class="page-title">Galería de Momentos</h1>
      </div>
    </div>

    <!-- Barra de Herramientas y Búsqueda -->
    <div class="list-toolbar">
      <div class="search-wrap">
        <Search class="search-icon" :size="16" />
        <input
            v-model="searchQuery"
            type="text"
            class="field-input search-input"
            placeholder="Buscar momentos por título o emoción..."
        />
      </div>

      <span class="list-count">{{ filteredGalleries.length }} álbum(es)</span>
    </div>

    <!-- Contenedor Principal -->
    <div class="cards-container-wrapper">
      <!-- Pestañas de Filtro por Tag / Emoción -->
      <div class="tags-tabs-container">
        <button
            v-for="tag in availableTags"
            :key="tag"
            type="button"
            class="tag-tab-item"
            :class="{ 'tag-tab-item--active': activeTag === tag }"
            @click="activeTag = tag"
        >
          <Sparkles v-if="tag !== 'Todos'" :size="12" />
          <span>{{ tag && tag.startsWith('#') ? tag : (tag === 'Todos' ? tag : `#${tag}`) }}</span>
        </button>
      </div>

      <!-- Estado de Carga -->
      <div v-if="loading" class="list-state">
        <Loader2 class="spin" :size="20" /> Cargando galería y multimedia...
      </div>

      <!-- Estado Vacío -->
      <div v-else-if="filteredGalleries.length === 0" class="list-state">
        <ImageIcon :size="20" /> No se encontraron publicaciones o recursos en la galería.
      </div>

      <!-- Cuadrícula de Tarjetas de Galería -->
      <div v-else class="gallery-grid">
        <article
            v-for="gallery in filteredGalleries"
            :key="gallery.id"
            class="gallery-card"
        >
          <!-- Área de Vista Previa de Imagen/Video -->
          <div class="media-preview-container">
            <template v-if="gallery.items && gallery.items.length > 0">
              <div
                  class="media-item-box"
                  @click="openViewer(gallery.items, 0, gallery.title)"
              >
                <!-- Renderizado de Video -->
                <template v-if="gallery.items[0].type === 'video'">
                  <video :src="gallery.items[0].file_url" class="media-thumb"></video>
                  <div class="play-overlay">
                    <div class="play-button-icon">
                      <Play :size="18" fill="currentColor" />
                    </div>
                  </div>
                </template>

                <!-- Renderizado de Imagen -->
                <template v-else>
                  <img
                      :src="gallery.items[0].file_url"
                      :alt="gallery.title"
                      class="media-thumb"
                      @error="($event.target as HTMLElement).style.display = 'none'"
                  />
                </template>

                <!-- Indicador de más fotos si el álbum tiene varias -->
                <div v-if="gallery.items.length > 1" class="items-count-badge">
                  +{{ gallery.items.length - 1 }}
                </div>

                <!-- Botón Flotante para Descarga -->
                <button
                    type="button"
                    class="btn-action-float btn-download"
                    title="Descargar archivo"
                    @click.stop="downloadFile(gallery.items[0].file_url, gallery.title)"
                >
                  <Download :size="14" />
                </button>

                <!-- Badge Flotante para Me Gusta -->
                <button
                    type="button"
                    class="btn-action-float btn-like-badge"
                    :class="{ 'is-liked': gallery.is_liked_by_user }"
                    @click.stop="toggleLike(gallery)"
                >
                  <Heart :size="13" :fill="gallery.is_liked_by_user ? '#EF4444' : 'none'" />
                  <span>{{ gallery.likes_count }}</span>
                </button>
              </div>
            </template>

            <!-- Sin Archivo Adjunto -->
            <div v-else class="empty-notice-media">
              <ImageIcon :size="24" />
              <span>Sin archivos adjuntos</span>
            </div>
          </div>

          <!-- Cuerpo de la Tarjeta -->
          <div class="gallery-card-body">
            <h3 class="gallery-card-title">{{ gallery.title }}</h3>
            <div class="gallery-tags-wrapper">
              <span v-if="gallery.emotion_tag" class="emotion-badge">
                #{{ gallery.emotion_tag.name }}
              </span>
              <span v-if="gallery.category_tag" class="category-badge">
                {{ gallery.category_tag }}
              </span>
            </div>
          </div>
        </article>
      </div>
    </div>

    <!-- Modal Visor de Multimedia -->
    <div v-if="selectedMediaModal" class="modal-overlay" @click.self="closeViewer">
      <div class="modal-card viewer-modal">
        <div class="modal-header">
          <div>
            <h2 class="modal-title">{{ selectedMediaModal.title }}</h2>
            <p class="modal-subtitle">
              Recurso {{ selectedMediaModal.currentIndex + 1 }} de {{ selectedMediaModal.items.length }}
            </p>
          </div>
          <button type="button" class="icon-close" @click="closeViewer">
            <X :size="18" />
          </button>
        </div>

        <div class="modal-body viewer-body">
          <!-- Botón Anterior -->
          <button v-if="selectedMediaModal.items.length > 1" class="carousel-control prev" @click="prevMedia">‹</button>

          <template v-if="selectedMediaModal.items[selectedMediaModal.currentIndex]">
            <video
                v-if="selectedMediaModal.items[selectedMediaModal.currentIndex].type === 'video'"
                :src="selectedMediaModal.items[selectedMediaModal.currentIndex].file_url"
                controls
                autoplay
                class="full-media-element"
            ></video>
            <img
                v-else
                :src="selectedMediaModal.items[selectedMediaModal.currentIndex].file_url"
                :alt="selectedMediaModal.title"
                class="full-media-element"
            />
          </template>

          <!-- Botón Siguiente -->
          <button v-if="selectedMediaModal.items.length > 1" class="carousel-control next" @click="nextMedia">›</button>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn-edit-card" @click="closeViewer">Cerrar</button>
          <button
              type="button"
              class="btn-blue"
              @click="downloadFile(selectedMediaModal.items[selectedMediaModal.currentIndex].file_url, selectedMediaModal.title)"
          >
            <Download :size="16" />
            <span>Descargar Archivo Actual</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ── Estilos Integrados con el Tema General ────────────────────────────── */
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

/* Toolbar y Filtros */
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

.list-count {
  font-size: 12px;
  color: #64748B;
  white-space: nowrap;
}

/* Contenedor Principal */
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

/* Pestañas de Tags */
.tags-tabs-container {
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 8px;
  margin-bottom: 1.25rem;
}

.tags-tabs-container::-webkit-scrollbar {
  height: 4px;
}

.tags-tabs-container::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 4px;
}

.tag-tab-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 20px;
  border: 1.5px solid #D8E2ED;
  background-color: #FFFFFF;
  color: #4A6FA5;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
}

.tag-tab-item:hover {
  border-color: #2563EB;
  color: #2563EB;
  background-color: #EEF2F8;
}

.tag-tab-item--active {
  background-color: #2563EB;
  color: #FFFFFF;
  border-color: #2563EB;
}

/* Grid de Galerías */
.gallery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 1.25rem;
  width: 100%;
}

.gallery-card {
  background: #FFFFFF;
  border: 1px solid #D8E2ED;
  border-radius: 12px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.gallery-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 20px rgba(12, 30, 61, 0.08);
}

/* Media Item */
.media-preview-container {
  position: relative;
  width: 100%;
  height: 180px;
  background-color: #0C1E3D;
  overflow: hidden;
}

.media-item-box {
  position: relative;
  width: 100%;
  height: 100%;
  cursor: pointer;
}

.media-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.3s ease;
}

.media-item-box:hover .media-thumb {
  transform: scale(1.05);
}

.play-overlay {
  position: absolute;
  inset: 0;
  background: rgba(12, 30, 61, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
}

.play-button-icon {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.95);
  color: #0C1E3D;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  transition: transform 0.2s ease;
}

.media-item-box:hover .play-button-icon {
  transform: scale(1.1);
}

.empty-notice-media {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #A8BDD8;
  gap: 6px;
  font-size: 12px;
}

/* Acciones Flotantes en la Imagen */
.btn-action-float {
  position: absolute;
  border: none;
  border-radius: 20px;
  cursor: pointer;
  z-index: 10;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 700;
  transition: all 0.2s ease;
}

.btn-download {
  top: 10px;
  right: 10px;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.9);
  color: #0C1E3D;
  justify-content: center;
  backdrop-filter: blur(4px);
}

.btn-download:hover {
  background: #FFFFFF;
  color: #2563EB;
  transform: scale(1.08);
}

.btn-like-badge {
  bottom: 10px;
  left: 10px;
  padding: 4px 10px;
  background: rgba(255, 255, 255, 0.9);
  color: #0C1E3D;
  backdrop-filter: blur(4px);
}

.btn-like-badge.is-liked {
  color: #EF4444;
}

.btn-like-badge:hover {
  background: #FFFFFF;
  transform: scale(1.05);
}

/* Cuerpo de la Tarjeta */
.gallery-card-body {
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.gallery-card-title {
  font-size: 14px;
  font-weight: 700;
  color: #0C1E3D;
  margin: 0;
  line-height: 1.35;
}

.gallery-tags-wrapper {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.emotion-badge {
  font-size: 11px;
  font-weight: 600;
  color: #2563EB;
  background-color: #EEF2F8;
  padding: 2px 8px;
  border-radius: 6px;
}

.category-badge {
  font-size: 11px;
  font-weight: 600;
  color: #64748B;
  background-color: #F4F7FA;
  padding: 2px 8px;
  border-radius: 6px;
  border: 1px solid #D8E2ED;
}

/* Modales y Utilidades */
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

.viewer-modal {
  max-width: 820px;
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

.viewer-body {
  display: flex;
  justify-content: center;
  align-items: center;
  background: #000000;
  padding: 0;
  max-height: 70vh;
}

.full-media-element {
  max-width: 100%;
  max-height: 70vh;
  object-fit: contain;
}

.modal-footer {
  padding: 1rem 1.5rem;
  border-top: 1px solid #D8E2ED;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  background: #F8FAFC;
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
  box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.btn-blue:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.48);
}

.btn-edit-card {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 42px;
  padding: 0 14px;
  font-size: 13px;
  font-weight: 600;
  border-radius: 8px;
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

.items-count-badge {
  position: absolute;
  top: 10px;
  left: 10px;
  background: rgba(0, 0, 0, 0.7);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  z-index: 5;
}

.carousel-control {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  background: rgba(0, 0, 0, 0.5);
  color: white;
  border: none;
  font-size: 2rem;
  padding: 0.2rem 0.8rem;
  cursor: pointer;
  z-index: 20;
  border-radius: 4px;
  transition: background 0.2s;
}

.carousel-control:hover {
  background: rgba(0, 0, 0, 0.8);
}

.carousel-control.prev {
  left: 10px;
}

.carousel-control.next {
  right: 10px;
}

.viewer-body {
  position: relative;
}

.viewer-body {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  background: #0F172A; /* Fondo oscuro elegante para el visor */
  padding: 1.5rem;
  min-height: 350px;
  max-height: 70vh;
  overflow: hidden;
}

.full-media-element {
  max-width: 100%;
  max-height: 65vh;
  width: auto;
  height: auto;
  object-fit: contain;
  border-radius: 6px;
  display: block;
}
</style>