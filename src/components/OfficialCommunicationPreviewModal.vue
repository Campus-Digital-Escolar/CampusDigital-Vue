<script setup lang="ts">
import { ref, computed } from 'vue'
import { Printer, X, FileText } from 'lucide-vue-next'
import type { OfficialCommunication } from '@/types/types'

const props = defineProps<{
  communication: OfficialCommunication | null
  show: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const isPrinting = ref(false)

// Formateador de fecha institucional en español
const formattedDate = computed(() => {
  if (!props.communication?.created_at) return ''
  const date = new Date(props.communication.created_at)
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(date)
})

function triggerPrint() {
  isPrinting.value = true
  setTimeout(() => {
    window.print()
    isPrinting.value = false
  }, 150)
}

const signatureUrl = computed(() => {
  return props.communication?.signature_url || null
})
</script>

<template>
  <Transition name="fade">
    <div v-if="show && communication" class="preview-overlay" @click.self="emit('close')">
      <div class="preview-modal-container">

        <header class="preview-actions-bar no-print">
          <div class="actions-left">
            <FileText :size="18" />
            <span class="preview-title">Previsualización de Documento Oficial</span>
          </div>

          <div class="actions-right">
            <button type="button" class="btn-action btn-print" @click="triggerPrint">
              <Printer :size="16" />
              <span>Imprimir / Guardar PDF</span>
            </button>

            <button type="button" class="btn-action btn-close" @click="emit('close')">
              <X :size="18" />
            </button>
          </div>
        </header>

        <div class="paper-wrapper">
          <div class="printable-paper" id="printable-communication">
            <div class="paper-inner-frame"></div>
            <!-- Esquinas ornamentales -->
            <div class="paper-corner paper-corner--tl"></div>
            <div class="paper-corner paper-corner--tr"></div>
            <div class="paper-corner paper-corner--bl"></div>
            <div class="paper-corner paper-corner--br"></div>

            <div class="paper-watermark" aria-hidden="true">
              <svg viewBox="0 0 100 100" fill="none" stroke="#0C1E3D" stroke-width="1">
                <circle cx="50" cy="50" r="45"/>
                <circle cx="50" cy="50" r="38"/>
                <polygon points="50,12 61,37 88,37 67,54 74,81 50,65 26,81 33,54 12,37 39,37" fill="#0C1E3D" stroke="none"/>
              </svg>
            </div>

            <div class="paper-content">
              <!-- Encabezado Institucional -->
              <header class="paper-header">
                <div class="institution-logo-brand">
                  <div class="crest-badge">
                    <svg viewBox="0 0 24 24" fill="none" stroke="#C9A84C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="12" cy="8" r="5"/>
                      <path d="M15.5 13.5 17 22l-5-3-5 3 1.5-8.5"/>
                    </svg>
                  </div>
                  <div class="institution-meta">
                    <h1 class="institution-title">{{ communication.school?.name || 'INSTITUTO EDUCATIVO' }}</h1>
                    <p class="institution-sub">Dirección General de Administración y Académica</p>
                    <p class="institution-dept">Departamento de Comunicación Institucional</p>
                  </div>
                </div>

                <div class="document-meta-box">
                  <div class="meta-row">
                    <span class="meta-label">Fecha</span>
                    <span class="meta-value">{{ formattedDate }}</span>
                  </div>
                  <div class="meta-row">
                    <span class="meta-label">Asunto</span>
                    <span class="meta-value meta-value--tag">{{ communication.category.toUpperCase() }}</span>
                  </div>
                </div>
              </header>

              <!-- Separador ornamental -->
              <div class="paper-sep">
                <div class="paper-sep-line"></div>
                <div class="paper-sep-diamond"></div>
                <div class="paper-sep-line"></div>
              </div>

              <!-- Título del Comunicado -->
              <section class="document-title-section">
                <h2 class="official-title">{{ communication.title }}</h2>
                <div class="title-underline"></div>
                <p v-if="communication.adjective_emotion" class="emotion-subtitle">
                  {{ communication.adjective_emotion }}
                </p>
              </section>

              <!-- Cuerpo del Documento -->
              <main class="document-body">
                <div class="document-text-content">{{ communication.body }}</div>
              </main>

              <!-- Sección de Cierre, Firmas y Validación Digital -->
              <footer class="document-footer">

                <!-- Sección Atentamente y Firma -->
                <div class="valediction-section">
                  <p class="valediction-text">A T E N T A M E N T E</p>

                  <div class="signatures-area">
                    <div class="signature-box">
                      <div class="signature-line">
                        <img
                            v-if="signatureUrl"
                            :src="signatureUrl"
                            alt="Firma Institucional"
                            class="signature-image"
                        />
                      </div>
                      <p class="signer-name">{{ communication.sender || 'Dirección General' }}</p>
                      <p class="signer-role">Emisor Oficial</p>
                    </div>
                  </div>
                </div>

                <!-- Sello Digital de Verificación -->
                <div class="digital-seal-row">
                  <div class="seal-info">
                    <span class="seal-title">Sello digital de autenticidad institucional</span>
                    <span class="seal-note">Este comunicado ha sido emitido digitalmente desde el portal institucional oficial.</span>
                  </div>
                </div>
              </footer>

            </div>
          </div>
        </div>

      </div>
    </div>
  </Transition>
</template>

<style scoped>
/* ── Estilos de Pantalla e Interfaz del Modal ───────────────────────── */
.preview-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(12, 30, 61, 0.55);
  backdrop-filter: blur(8px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
}

.preview-modal-container {
  width: 100%;
  max-width: 900px;
  height: 90vh;
  display: flex;
  flex-direction: column;
  background: #0C1E3D;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.4);
}

.preview-actions-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.85rem 1.25rem;
  background: #0C1E3D;
  border-bottom: 1px solid #244D8A;
  color: #ffffff;
}

.actions-left {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #C9A84C;
}

.preview-title {
  font-size: 14px;
  font-weight: 600;
  color: #f8fafc;
}

.actions-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 14px;
  border-radius: 6px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  border: none;
  font-family: inherit;
}

.btn-print {
  background: #2563eb;
  color: #ffffff;
}

.btn-print:hover {
  background: #1d4ed8;
}

.btn-close {
  background: rgba(255, 255, 255, 0.08);
  color: #94a3b8;
  padding: 0 10px;
}

.btn-close:hover {
  background: #ef4444;
  color: #ffffff;
}

.paper-wrapper {
  flex: 1;
  overflow-y: auto;
  padding: 2rem;
  background: #1A3560;
  display: flex;
  justify-content: center;
}

/* ══════════════════════════════════════════════
   HOJA · DISEÑO INSTITUCIONAL CLÁSICO
══════════════════════════════════════════════ */
.printable-paper {
  position: relative;
  width: 210mm;
  min-height: 297mm;
  background: #ffffff;
  border: 3px solid #0C1E3D;
  border-radius: 4px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.3);
  box-sizing: border-box;
  overflow: hidden;
}

/* Marco interior dorado */
.paper-inner-frame {
  position: absolute;
  inset: 8px;
  border: 1px solid #C9A84C;
  border-radius: 2px;
  pointer-events: none;
  z-index: 0;
}

/* Esquinas ornamentales */
.paper-corner {
  position: absolute;
  width: 22px;
  height: 22px;
  z-index: 2;
}
.paper-corner--tl { top: 14px; left: 14px; border-top: 2px solid #C9A84C; border-left: 2px solid #C9A84C; }
.paper-corner--tr { top: 14px; right: 14px; border-top: 2px solid #C9A84C; border-right: 2px solid #C9A84C; }
.paper-corner--bl { bottom: 14px; left: 14px; border-bottom: 2px solid #C9A84C; border-left: 2px solid #C9A84C; }
.paper-corner--br { bottom: 14px; right: 14px; border-bottom: 2px solid #C9A84C; border-right: 2px solid #C9A84C; }

/* Marca de agua */
.paper-watermark {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 0;
}
.paper-watermark svg { opacity: .035; width: 340px; height: 340px; }

/* Contenido real */
.paper-content {
  position: relative;
  z-index: 1;
  padding: 24mm 22mm 20mm;
  display: flex;
  flex-direction: column;
  min-height: 100%;
  box-sizing: border-box;
  color: #1e293b;
  font-family: 'Georgia', 'Times New Roman', serif;
}

/* ── Header ── */
.paper-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}

.institution-logo-brand {
  display: flex;
  align-items: center;
  gap: 14px;
}

.crest-badge {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: #0C1E3D;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.crest-badge svg { width: 22px; height: 22px; }

.institution-meta {
  font-family: system-ui, -apple-system, sans-serif;
}

.institution-title {
  font-size: 13.5px;
  font-weight: 800;
  letter-spacing: 1.2px;
  color: #0C1E3D;
  text-transform: uppercase;
  margin: 0;
}

.institution-sub {
  font-size: 10.5px;
  font-weight: 700;
  color: #4A6FA5;
  margin: 3px 0 0;
}

.institution-dept {
  font-size: 9.5px;
  color: #7A9CC5;
  margin: 1px 0 0;
}

.document-meta-box {
  font-family: system-ui, -apple-system, sans-serif;
  border: 1px solid #C9A84C;
  border-radius: 6px;
  padding: 9px 13px;
  background: rgba(201, 168, 76, 0.06);
  min-width: 170px;
}

.meta-row {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  font-size: 10px;
  padding: 2px 0;
}

.meta-label {
  font-weight: 700;
  color: #4A6FA5;
  letter-spacing: 0.4px;
  text-transform: uppercase;
  font-size: 9px;
}

.meta-value {
  color: #0C1E3D;
  font-weight: 700;
  text-align: right;
}

.meta-value--tag {
  color: #244D8A;
}

/* Separador ornamental */
.paper-sep {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 18px 0;
}
.paper-sep-line { flex: 1; height: 1px; background: #C9A84C; opacity: .5; }
.paper-sep-diamond { width: 6px; height: 6px; background: #C9A84C; transform: rotate(45deg); flex-shrink: 0; }

/* Título del documento */
.document-title-section {
  text-align: center;
  margin-bottom: 22px;
}

.official-title {
  font-size: 19px;
  font-weight: 700;
  color: #0C1E3D;
  margin: 0;
  line-height: 1.35;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}

.title-underline {
  width: 140px;
  height: 1.5px;
  margin: 8px auto 0;
  background: linear-gradient(90deg, transparent, #C9A84C 30%, #C9A84C 70%, transparent);
}

.emotion-subtitle {
  font-size: 11.5px;
  font-style: italic;
  color: #4A6FA5;
  margin: 8px 0 0;
  font-family: system-ui, -apple-system, sans-serif;
}

/* Cuerpo */
.document-body {
  flex: 1;
  font-size: 13.5px;
  line-height: 1.7;
  color: #1e293b;
  text-align: justify;
}

.document-text-content {
  white-space: pre-wrap;
  word-break: break-word;
  text-indent: 26px;
}

/* ── Cierre, Firmas y Atentamente ── */
.document-footer {
  margin-top: 24px;
  font-family: system-ui, -apple-system, sans-serif;
}

.valediction-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 24px;
}

.valediction-text {
  font-family: 'Georgia', 'Times New Roman', serif;
  font-size: 12px;
  font-weight: 700;
  color: #0C1E3D;
  letter-spacing: 3px;
  margin: 0 0 16px 0;
  text-align: center;
}

.signatures-area {
  display: flex;
  justify-content: center;
  width: 100%;
}

.signature-box {
  text-align: center;
  width: 260px;
}

.signature-line {
  height: 50px;
  border-bottom: 1.5px solid #0C1E3D;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  margin-bottom: 8px;
}

.signature-image {
  max-height: 48px;
  object-fit: contain;
  opacity: .9;
}

.signer-name {
  font-size: 11.5px;
  font-weight: 700;
  color: #0C1E3D;
  margin: 0;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}

.signer-role {
  font-size: 9.5px;
  color: #7A9CC5;
  margin: 2px 0 0;
  letter-spacing: 0.3px;
}

/* Sello digital */
.digital-seal-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  border: 1px dashed rgba(201, 168, 76, 0.5);
  border-radius: 8px;
  padding: 10px 14px;
  background: rgba(201, 168, 76, 0.04);
}

.seal-info {
  display: flex;
  flex-direction: column;
  gap: 1px;
  text-align: center;
}

.seal-title {
  font-size: 10px;
  font-weight: 700;
  color: #0C1E3D;
}

.seal-note {
  font-size: 8.5px;
  color: #94a3b8;
}

/* ── Animaciones ── */
.fade-enter-active, .fade-leave-active { transition: opacity .22s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

/* ── Responsive (pantalla) ── */
@media (max-width: 720px) {
  .printable-paper { width: 100%; }
  .paper-content { padding: 14mm 12mm 14mm; }
  .paper-header { flex-direction: column; gap: 14px; }
  .document-meta-box { width: 100%; }
}

/* ── REGLAS ESTRICTAS DE IMPRESIÓN (PRINT MEDIA QUERY) ──────────────── */
@media print {
  body > *:not(.preview-overlay) {
    display: none !important;
  }

  .preview-overlay {
    position: fixed !important;
    top: 0 !important;
    left: 0 !important;
    width: 100vw !important;
    height: 100vh !important;
    padding: 0 !important;
    margin: 0 !important;
    background: #ffffff !important;
    backdrop-filter: none !important;
    z-index: 99999 !important;
    display: flex !important;
    justify-content: center !important;
    align-items: flex-start !important;
  }

  .preview-modal-container {
    width: 100% !important;
    max-width: 100% !important;
    height: 100% !important;
    box-shadow: none !important;
    border-radius: 0 !important;
    background: transparent !important;
  }

  .no-print {
    display: none !important;
  }

  .paper-wrapper {
    padding: 0 !important;
    margin: 0 !important;
    background: transparent !important;
    overflow: visible !important;
  }

  .printable-paper {
    position: relative !important;
    top: 0 !important;
    left: 0 !important;
    width: 100% !important;
    min-height: 100vh !important;
    box-shadow: none !important;
    border: 2px solid #0C1E3D !important;
    page-break-after: avoid !important;
    page-break-inside: avoid !important;
  }
}

@page {
  size: A4 portrait;
  margin: 0mm;
}
</style>