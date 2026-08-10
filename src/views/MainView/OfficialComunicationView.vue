<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useApi } from '@/composables/useApi'
import type { OfficialCommunication } from '@/types/types'
import OfficialCommunicationPreviewModal from '@/components/OfficialCommunicationPreviewModal.vue'
import {
  Search, Loader, FileText, ShieldAlert,
  Info, Calendar, Sparkles, Printer, Paperclip, Download, User, Tag, Heart
} from 'lucide-vue-next'

// ── Estado de Previsualización e Impresión ───────────────────────────────
const showPreview = ref<boolean>(false)
const selectedCommunication = ref<OfficialCommunication | null>(null)

// ── Estado Principal ──────────────────────────────────────────────────────
const communications = ref<OfficialCommunication[]>([])
const loading = ref<boolean>(false)
const searchQuery = ref<string>('')
const activeCategoryFilter = ref<string>('all')

// ── Carga de Datos (Solo lecturas publicadas) ────────────────────────────
async function fetchCommunications(): Promise<void> {
  loading.value = true
  try {
    const { data } = await useApi('official-communications').get().json()
    if (data.value?.data) {
      // Filtrar únicamente comunicados en estado publicado
      communications.value = data.value.data.filter(
          (item: OfficialCommunication) => item.status === 'published'
      )
    }
  } catch (error) {
    console.error('Error al cargar comunicados oficiales:', error)
  } finally {
    loading.value = false
  }
}

// ── Filtrado Reactivo ──────────────────────────────────────────────────────
const filteredCommunications = computed(() => {
  return communications.value.filter((item) => {
    const matchesCategory =
        activeCategoryFilter.value === 'all' || item.category === activeCategoryFilter.value
    const query = searchQuery.value.toLowerCase().trim()
    const matchesSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.body.toLowerCase().includes(query) ||
        (item.sender && item.sender.toLowerCase().includes(query))

    return matchesCategory && matchesSearch
  })
})

// ── Helpers Visuales ──────────────────────────────────────────────────────
function formatDate(isoString?: string): string {
  if (!isoString) return ''
  const date = new Date(isoString)
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(date)
}

function openPdfModal(item: OfficialCommunication): void {
  selectedCommunication.value = item
  showPreview.value = true
}

// Descargar archivo individual
async function downloadMedia(fileUrl: string, filename?: string) {
  try {
    const response = await fetch(fileUrl, { method: 'GET', mode: 'cors' })
    if (!response.ok) throw new Error('HTTP error')
    const blob = await response.blob()
    const blobUrl = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = blobUrl
    a.download = filename || fileUrl.split('/').pop() || 'adjunto'
    document.body.appendChild(a)
    a.click()
    setTimeout(() => {
      window.URL.revokeObjectURL(blobUrl)
      document.body.removeChild(a)
    }, 100)
  } catch {
    const a = document.createElement('a')
    a.href = fileUrl
    a.target = '_blank'
    a.download = filename || fileUrl.split('/').pop() || 'adjunto'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }
}

onMounted(() => {
  fetchCommunications()
})
</script>

<template>
  <div class="students-page">
    <!-- Encabezado de Página -->
    <header class="page-header">
      <div>
        <p class="page-eyebrow">Portal Institucional</p>
        <h1 class="page-title">Comunicados Oficiales</h1>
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
      <span class="list-count">{{ filteredCommunications.length }} comunicado(s) disponible(s)</span>
    </div>

    <!-- Pestañas de Filtrado por Categoría (INTACTAS) -->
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
      <p>No hay comunicados oficiales publicados en esta sección.</p>
    </div>

    <!-- Feed con la estructura/diseño de Muro de Publicaciones -->
    <div v-else class="cards-container-wrapper">
      <div class="feed-grid">
        <article
            v-for="item in filteredCommunications"
            :key="item.id"
            class="post-card"
        >
          <!-- Encabezado de Publicación (Autor, Fecha y Tags) -->
          <header class="post-card-header">
            <div class="author-avatar">
              <User :size="20" class="avatar-icon" />
            </div>
            <div class="author-info">
              <h3 class="author-name">{{ item.sender || 'Dirección General' }}</h3>
              <span class="post-date">
                <Calendar :size="12" /> {{ formatDate(item.created_at) }}
              </span>
            </div>

            <!-- Etiquetas de Categoría y Emoción -->
            <div class="post-tags-container">
              <span class="tag-badge value-badge">
                <Tag :size="12" /> {{ item.category }}
              </span>
              <span v-if="item.adjective_emotion" class="tag-badge emotion-badge">
                <Heart :size="12" /> {{ item.adjective_emotion }}
              </span>
            </div>
          </header>

          <!-- Contenido del Comunicado -->
          <div class="post-content">
            <h2 class="post-title">{{ item.title }}</h2>
            <p class="post-body">{{ item.body }}</p>
          </div>

          <!-- Archivos Adjuntos (Si los incluye) -->
          <div v-if="item.attachments && item.attachments.length > 0" class="attachments-block">
            <span class="attachments-title">
              <Paperclip :size="13" />
              Archivos Adjuntos ({{ item.attachments.length }})
            </span>
            <div class="attachments-list">
              <button
                  v-for="(file, idx) in item.attachments"
                  :key="idx"
                  type="button"
                  class="btn-extra-download"
                  @click="downloadMedia(typeof file === 'string' ? file : file.url, typeof file === 'string' ? `Adjunto_${idx + 1}` : file.name)"
              >
                <Download :size="13" />
                <span>{{ typeof file === 'string' ? `Adjunto ${idx + 1}` : file.name }}</span>
              </button>
            </div>
          </div>

          <!-- Pie de tarjeta con Acción Unificada (Imprimir) -->
          <footer class="post-card-footer">
            <button
                type="button"
                class="btn-blue-action"
                title="Generar o Imprimir versión en PDF"
                @click="openPdfModal(item)"
            >
              <Printer :size="14" />
              <span>Imprimir PDF</span>
            </button>
          </footer>
        </article>
      </div>
    </div>
  </div>

  <!-- Modal Previsualización e Impresión de PDF -->
  <OfficialCommunicationPreviewModal
      :show="showPreview"
      :communication="selectedCommunication"
      @close="showPreview = false"
  />
</template>

<style scoped>
/* ── Estilos Generales y Header ────────────────────────────────────────── */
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

/* ── Toolbar & Filtros ─────────────────────────────────────────────────── */
.list-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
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

.list-count {
  font-size: 12px;
  color: #64748B;
}

/* ── Estilos de Tabs Equidistantes (Intactos) ──────────────────────────── */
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

/* ── Feed y Tarjetas con Estilo de Muro de Publicaciones ──────────────── */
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

/* Archivos Adjuntos */
.attachments-block {
  background: #F8FAFC;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid #E2E8F0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.attachments-title {
  font-size: 12px;
  font-weight: 600;
  color: #64748B;
  display: flex;
  align-items: center;
  gap: 6px;
}

.attachments-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.btn-extra-download {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  padding: 5px 10px;
  border-radius: 6px;
  background: #FFFFFF;
  border: 1px solid #CBD5E1;
  color: #0C1E3D;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-extra-download:hover {
  border-color: #2563EB;
  color: #2563EB;
  background: #EFF6FF;
}

/* Pie de Tarjeta y Botón de Acción */
.post-card-footer {
  border-top: 1px solid #F1F5F9;
  padding-top: 10px;
  display: flex;
  justify-content: flex-end;
}

.btn-blue-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 16px;
  background-color: #2563EB;
  color: #FFFFFF;
  border: none;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.btn-blue-action:hover {
  background-color: #1D4ED8;
}

/* Estados de Carga y Vacío */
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

@media (max-width: 768px) {
  .feed-grid {
    width: 100%;
  }
}
</style>