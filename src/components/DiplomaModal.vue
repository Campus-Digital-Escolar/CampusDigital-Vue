<script setup lang="ts">
import { computed } from 'vue'
import { X, Printer } from 'lucide-vue-next'
import type { Diploma } from '@/types/types'

const props = withDefaults(defineProps<{
  show: boolean
  diploma: Diploma | null
}>(), {
  show: false,
  diploma: null
})

defineEmits<{
  (e: 'close'): void
}>()

// ── Fecha formateada ──────────────────────────────────────────────────────────
const months = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']

const formattedDate = computed(() => {
  const dateVal = props.diploma?.issued_at || props.diploma?.date
  if (!dateVal) return ''
  const dateObj = new Date(dateVal)
  if (isNaN(dateObj.getTime())) return String(dateVal)
  const d = dateObj.getUTCDate()
  const m = dateObj.getUTCMonth()
  const y = dateObj.getUTCFullYear()
  return `${d} de ${months[m]} de ${y}`
})

const periodLabel = computed(() => {
  return props.diploma?.academic_period?.name || ''
})

// ── Imprimir / Descargar ──────────────────────────────────────────────────────
function handlePrint() {
  window.print()
}
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="show" class="dm-overlay" @click.self="$emit('close')" role="dialog" aria-modal="true" aria-label="Vista previa de diploma">
        <div class="dm-card glass-card">

          <!-- ── HEADER ── -->
          <div class="dm-header no-print">
            <div>
              <h2 class="dm-title">Reconocimiento Académico</h2>
              <p class="dm-sub">Vista de impresión y descarga</p>
            </div>
            <button type="button" class="icon-close" @click="$emit('close')" aria-label="Cerrar">
              <X :size="18" />
            </button>
          </div>

          <!-- ── BODY: Solo preview sin inputs ── -->
          <div class="dm-body">
            <div class="dm-preview-col">
              <div class="preview-bg">
                <!-- ═══════════════════════════════════════════
                    DIPLOMA · DISEÑO 1 · CLÁSICO INSTITUCIONAL
                ═══════════════════════════════════════════ -->
                <div class="dip">
                  <!-- Marco interior dorado -->
                  <div class="dip-inner-frame"></div>

                  <!-- Esquinas ornamentales -->
                  <div class="dip-corner dip-corner--tl"></div>
                  <div class="dip-corner dip-corner--tr"></div>
                  <div class="dip-corner dip-corner--bl"></div>
                  <div class="dip-corner dip-corner--br"></div>

                  <!-- Marca de agua -->
                  <div class="dip-watermark" aria-hidden="true">
                    <svg viewBox="0 0 100 100" fill="none" stroke="#0C1E3D" stroke-width="1">
                      <circle cx="50" cy="50" r="45"/>
                      <circle cx="50" cy="50" r="38"/>
                      <polygon points="50,12 61,37 88,37 67,54 74,81 50,65 26,81 33,54 12,37 39,37" fill="#0C1E3D" stroke="none"/>
                    </svg>
                  </div>

                  <!-- TOP: logo + institución + título -->
                  <div class="dip-top">
                    <div class="dip-logo">
                      <img v-if="diploma?.schoolLogo" :src="diploma.schoolLogo" alt="Logo" class="dip-logo-img" />
                      <svg v-else viewBox="0 0 24 24" fill="none" stroke="#C9A84C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="12" cy="8" r="5"/>
                        <path d="M15.5 13.5 17 22l-5-3-5 3 1.5-8.5"/>
                      </svg>
                    </div>
                    <p class="dip-school">{{ diploma?.schoolName || 'Instituto Educativo' }}</p>
                    <div class="dip-sep">
                      <div class="dip-sep-line"></div>
                      <div class="dip-sep-diamond"></div>
                      <div class="dip-sep-line"></div>
                    </div>
                    <p class="dip-recog-title">{{ 'RECONOCIMIENTO AL MÉRITO ACADÉMICO' }}</p>
                    <p class="dip-period">{{ periodLabel }}</p>
                  </div>

                  <!-- MID: nombre + promedio -->
                  <div class="dip-mid">
                    <p class="dip-grant">Otorga el presente reconocimiento a:</p>
                    <p class="dip-name">{{ diploma?.studentName || 'NOMBRE DEL ALUMNO' }}</p>
                    <div class="dip-name-line"></div>
                    <p class="dip-body-text">Por haber obtenido durante el período el siguiente promedio general:</p>
                    <p class="dip-avg">{{ diploma?.average ? parseFloat(String(diploma.average)).toFixed(1) : '10.0' }}</p>
                    <p class="dip-avg-label">Promedio general</p>
                  </div>

                  <!-- BOT: fecha + sello + firma -->
                  <div class="dip-bot">
                    <div class="dip-date">
                      {{ diploma?.location || 'Torreón, Coahuila' }}<br>{{ formattedDate }}
                    </div>

                    <div class="dip-sello" aria-hidden="true">
                      <span class="dip-sello-text">Sello<br>oficial</span>
                    </div>

                    <div class="dip-sig">
                      <div class="dip-sig-image">
                        <img v-if="diploma?.signatureImage" :src="diploma.signatureImage" alt="Firma" class="dip-sig-img" />
                        <svg v-else viewBox="0 0 80 24" fill="none" stroke="#0C1E3D" stroke-width="1.2" stroke-linecap="round">
                          <path d="M4 18 Q16 4 22 14 Q26 20 32 8 Q38 0 44 12 Q50 20 58 10 Q64 4 70 14 L76 18"/>
                        </svg>
                      </div>
                      <div class="dip-sig-line"></div>
                      <p class="dip-sig-name">{{ diploma?.signatureName || 'Dr. Alejandro Morales V.' }}</p>
                      <p class="dip-sig-title">{{ diploma?.signatureTitle || 'Director General' }}</p>
                    </div>
                  </div>
                </div>
                <!-- ═══ FIN DIPLOMA ═══ -->
              </div>
            </div>
          </div>

          <!-- ── FOOTER CON ACCIONES DE DESCARGA / IMPRESIÓN ── -->
          <div class="dm-footer no-print">
            <button type="button" class="btn btn-outline" @click="$emit('close')">Cerrar</button>
            <button type="button" class="btn btn-primary" @click="handlePrint">
              <Printer :size="14" />
              Imprimir / Guardar PDF
            </button>
          </div>

        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
/* ── Overlay ── */
.dm-overlay {
  position: fixed;
  inset: 0;
  background: rgba(12, 30, 61, 0.45);
  backdrop-filter: blur(8px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

/* ── Modal card ── */
.dm-card {
  width: 100%;
  max-width: 960px;
  max-height: 92vh;
  background: #fff;
  border-radius: var(--radius-lg, 16px);
  border: 1px solid var(--border-default, #C8D8EC);
  box-shadow: 0 20px 40px rgba(12, 30, 61, 0.18);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* ── Header ── */
.dm-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid var(--border-default, #C8D8EC);
  flex-shrink: 0;
}

.dm-title {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--text-main, #0C1E3D);
  margin: 0 0 3px;
}

.dm-sub {
  font-size: 12px;
  color: var(--text-muted, #4A6FA5);
  margin: 0;
}

.icon-close {
  width: 32px; height: 32px;
  border: none; border-radius: 6px;
  background: transparent; cursor: pointer;
  color: var(--text-muted, #4A6FA5);
  display: flex; align-items: center; justify-content: center;
  transition: background .15s, color .15s;
}
.icon-close:hover { background: var(--error-soft, rgba(179,74,58,.08)); color: var(--error, #B34A3A); }

/* ── Body ── */
.dm-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow: hidden;
}

/* ── Preview col ── */
.dm-preview-col {
  padding: 1.5rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: #EEF2F8;
  align-items: center;
  justify-content: center;
}

.preview-bg {
  width: 100%;
  max-width: 820px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* ── Botones ── */
.btn { display: inline-flex; align-items: center; gap: 6px; border: none; border-radius: 8px; font-size: 13px; font-weight: 600; padding: 8px 16px; cursor: pointer; font-family: inherit; transition: background .18s; }
.btn-primary { background: #0C1E3D; color: #fff; }
.btn-primary:hover { background: #1A3560; }
.btn-outline { background: transparent; border: 1.5px solid #A8BDD8; color: #0C1E3D; }
.btn-outline:hover { background: #EEF2F8; }

/* ══════════════════════════════════════════════
    DIPLOMA · DISEÑO 1 · CLÁSICO INSTITUCIONAL
══════════════════════════════════════════════ */
.dip {
  background: #FFFFFF;
  border: 3px solid #0C1E3D;
  border-radius: 4px;
  padding: 22px 28px;
  aspect-ratio: 1.41 / 1;
  width: 100%;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  box-shadow: 0 10px 25px rgba(0,0,0,0.08);
}

.dip-inner-frame {
  position: absolute;
  inset: 8px;
  border: 1px solid #C9A84C;
  border-radius: 2px;
  pointer-events: none;
  z-index: 0;
}

.dip-corner {
  position: absolute;
  width: 22px; height: 22px;
  z-index: 2;
}
.dip-corner--tl { top: 14px; left: 14px; border-top: 2px solid #C9A84C; border-left: 2px solid #C9A84C; }
.dip-corner--tr { top: 14px; right: 14px; border-top: 2px solid #C9A84C; border-right: 2px solid #C9A84C; }
.dip-corner--bl { bottom: 14px; left: 14px; border-bottom: 2px solid #C9A84C; border-left: 2px solid #C9A84C; }
.dip-corner--br { bottom: 14px; right: 14px; border-bottom: 2px solid #C9A84C; border-right: 2px solid #C9A84C; }

.dip-watermark {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 0;
}
.dip-watermark svg { opacity: .04; width: 160px; height: 160px; }

.dip-top, .dip-mid, .dip-bot { position: relative; z-index: 1; }

.dip-top {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.dip-logo {
  width: 44px; height: 44px;
  border-radius: 50%;
  background: #0C1E3D;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
}
.dip-logo svg { width: 22px; height: 22px; }
.dip-logo-img { width: 100%; height: 100%; object-fit: cover; }

.dip-school {
  font-size: 8.5px;
  font-weight: 700;
  letter-spacing: 1.8px;
  color: #0C1E3D;
  text-transform: uppercase;
  text-align: center;
}

.dip-sep {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 200px;
  margin: 2px 0;
}
.dip-sep-line { flex: 1; height: 1px; background: #C9A84C; opacity: .55; }
.dip-sep-diamond { width: 5px; height: 5px; background: #C9A84C; transform: rotate(45deg); flex-shrink: 0; }

.dip-recog-title {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1.2px;
  color: #0C1E3D;
  text-transform: uppercase;
  text-align: center;
}

.dip-period {
  font-size: 8px;
  letter-spacing: .8px;
  color: #4A6FA5;
  text-transform: uppercase;
  text-align: center;
}

.dip-mid {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  text-align: center;
}

.dip-grant { font-size: 8px; color: #4A6FA5; font-style: italic; }

.dip-name {
  font-size: 18px;
  font-weight: 700;
  color: #0C1E3D;
  letter-spacing: -.3px;
  line-height: 1.15;
}

.dip-name-line {
  width: 100%;
  max-width: 280px;
  height: 1.5px;
  background: linear-gradient(90deg, transparent, #C9A84C 30%, #C9A84C 70%, transparent);
  margin: 2px 0;
}

.dip-body-text { font-size: 8px; color: #4A6FA5; max-width: 320px; line-height: 1.5; }

.dip-avg {
  font-size: 26px;
  font-weight: 700;
  color: #C9A84C;
  line-height: 1;
}

.dip-avg-label { font-size: 8px; color: #7A9CC5; letter-spacing: .5px; }

.dip-bot {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
}

.dip-date { font-size: 8px; color: #4A6FA5; line-height: 1.5; }

.dip-sello {
  width: 46px; height: 46px;
  border-radius: 50%;
  border: 2px dashed rgba(201,168,76,.3);
  display: flex; align-items: center; justify-content: center;
}
.dip-sello-text {
  font-size: 6.5px; font-weight: 700; letter-spacing: .5px;
  color: rgba(201,168,76,.4); text-transform: uppercase;
  text-align: center; line-height: 1.2;
}

.dip-sig {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 110px;
}

.dip-sig-image {
  height: 18px;
  display: flex; align-items: center; justify-content: center;
}
.dip-sig-img { max-height: 18px; max-width: 90px; object-fit: contain; opacity: .7; }
.dip-sig-image svg { height: 16px; width: 70px; opacity: .5; }

.dip-sig-line { width: 100%; border-top: 1px solid #0C1E3D; margin-top: 2px; }
.dip-sig-name { font-size: 8.5px; font-weight: 700; color: #0C1E3D; text-align: center; }
.dip-sig-title { font-size: 7.5px; color: #4A6FA5; text-align: center; }

/* ── Footer ── */
.dm-footer {
  display: flex;
  justify-content: flex-end;
  gap: .75rem;
  padding: 1rem 1.5rem;
  border-top: 1px solid var(--border-default, #C8D8EC);
  background: #F7F9FC;
  flex-shrink: 0;
}

/* ── Estilos para impresión limpia (Oculta interfaz de app y ajusta el diploma a página completa) ── */
@media print {
  body * {
    visibility: hidden;
  }
  .dip, .dip * {
    visibility: visible;
  }
  .dm-overlay {
    position: absolute;
    inset: 0;
    background: transparent;
    backdrop-filter: none;
    padding: 0;
  }
  .dm-card {
    box-shadow: none;
    border: none;
    max-width: 100% !important;
    max-height: 100% !important;
  }
  .no-print {
    display: none !important;
  }
  .dip {
    position: absolute;
    left: 0;
    top: 0;
    width: 100vw;
    height: 100vh;
    border: 4px solid #0C1E3D !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
}

.fade-enter-active, .fade-leave-active { transition: opacity .22s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>