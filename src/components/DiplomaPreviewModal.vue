<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue'
import { useApi } from '@/composables/useApi'
import { X, Upload, Save, Loader } from 'lucide-vue-next'
import type { Diploma, Student, AcademicPeriod, SchoolYear, GradingPeriod } from '@/types/types'

const props = withDefaults(defineProps<{
  show: boolean
  mode?: 'create' | 'edit'
  student?: Student | null
  diplomaToEdit?: Diploma | null
  academicPeriods?: AcademicPeriod[]
  schoolYears?: SchoolYear[]
  gradingPeriods?: GradingPeriod[]
}>(), {
  mode: 'create',
  student: null,
  diplomaToEdit: null,
  academicPeriods: () => [],
  schoolYears: () => [],
  gradingPeriods: () => [],
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'saved', diploma: Diploma): void
}>()

// ── Refs de archivos ──────────────────────────────────────────────────────────
const saving            = ref(false)
const errorMessage      = ref<string | null>(null)
const logoInputRef      = ref<HTMLInputElement | null>(null)
const signatureInputRef = ref<HTMLInputElement | null>(null)
const logoFile          = ref<File | null>(null)
const signatureFile     = ref<File | null>(null)

const selectedGradingPeriodId = ref<number | string>('')

// ── Formulario ────────────────────────────────────────────────────────────────
const form = reactive<Diploma>({
  id:             '',
  title:          'RECONOCIMIENTO AL MÉRITO ACADÉMICO',
  studentName:    '',
  average:        '10.0',
  schoolName:     'Instituto Educativo Hispanoamericano',
  schoolLogo:     null,
  academic_period: { id: 0, name: '', start_date: '', end_date: '', active: false, school_year: { id: 0, name: '', start_date: '', end_date: '', active: false } },
  school_year:    { id: 0, name: '', start_date: '', end_date: '', active: false },
  location:       'Torreón, Coahuila',
  date:           new Date(),
  signatureTitle: 'Director General',
  signatureName:  'Dr. Alejandro Morales V.',
  signatureImage: null,
  file:           null,
  issued_at:      new Date().toISOString().split('T')[0],
  created_at:     '',
})

// ── Sincronizar al abrir ──────────────────────────────────────────────────────
watch([() => props.show, () => props.diplomaToEdit, () => props.student], () => {
  if (!props.show) return
  errorMessage.value = null
  selectedGradingPeriodId.value = ''

  if (props.mode === 'edit' && props.diplomaToEdit) {
    Object.assign(form, props.diplomaToEdit)
    if (props.diplomaToEdit.date) form.date = new Date(props.diplomaToEdit.date)
  } else {
    form.id        = 'temp_' + Date.now()
    form.title     = 'RECONOCIMIENTO AL MÉRITO ACADÉMICO'
    form.issued_at = new Date().toISOString().split('T')[0]
    form.schoolLogo     = null
    form.signatureImage = null
    logoFile.value      = null
    signatureFile.value = null

    if (props.student) {
      form.studentName = `${props.student.name} ${props.student.lastname}`.toUpperCase()
      form.average     = String(props.student.grade_average || '10.0')
    }
    if (props.schoolYears.length)     form.school_year     = props.schoolYears.find(y => y.active) ?? props.schoolYears[0]
    if (props.academicPeriods.length) form.academic_period = props.academicPeriods.find(p => p.active) ?? props.academicPeriods[0]
  }
}, { immediate: true })

// ── Período de calificación → autocompletar contexto ─────────────────────────
function handleGradingPeriodChange() {
  const gp = props.gradingPeriods.find(g => g.id === Number(selectedGradingPeriodId.value))
  if (!gp) return
  form.academic_period = gp.academic_period
  form.school_year     = gp.academic_period.school_year
  form.title           = `RECONOCIMIENTO - ${gp.name.toUpperCase()}`
}

// ── Archivos ──────────────────────────────────────────────────────────────────
function onLogoSelected(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) { logoFile.value = file; form.schoolLogo = URL.createObjectURL(file) }
}

function onSignatureSelected(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) { signatureFile.value = file; form.signatureImage = URL.createObjectURL(file) }
}

// ── Fecha formateada ──────────────────────────────────────────────────────────
const months = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']

const formattedDate = computed(() => {
  if (!form.issued_at) return ''
  const [y, m, d] = form.issued_at.split('-').map(Number)
  return `${d} de ${months[m - 1]} de ${y}`
})

const periodLabel = computed(() => {
  if (selectedGradingPeriodId.value) {
    const gp = props.gradingPeriods.find(g => g.id === Number(selectedGradingPeriodId.value))
    if (gp) return gp.name
  }
  return form.academic_period?.name || ''
})

// ── Guardar ───────────────────────────────────────────────────────────────────
async function saveDiploma() {
  errorMessage.value = null
  saving.value = true
  try {
    const fd = new FormData()
    fd.append('title', form.title)
    fd.append('student_name', form.studentName)
    fd.append('average', String(form.average))
    fd.append('school_name', form.schoolName)
    fd.append('location', form.location)
    fd.append('signature_title', form.signatureTitle)
    fd.append('signature_name', form.signatureName)
    fd.append('issued_at', form.issued_at)
    if (props.student?.id)          fd.append('student_id', String(props.student.id))
    if (form.academic_period?.id)   fd.append('academic_period_id', String(form.academic_period.id))
    if (form.school_year?.id)       fd.append('school_year_id', String(form.school_year.id))
    if (logoFile.value)             fd.append('logo', logoFile.value)
    if (signatureFile.value)        fd.append('signature', signatureFile.value)

    let res
    if (props.mode === 'edit' && form.id && !String(form.id).startsWith('temp_')) {
      fd.append('_method', 'PUT')
      res = await useApi(`student-diplomas/${form.id}`).post(fd).json<{ status: boolean; data: Diploma }>()
    } else {
      res = await useApi('student-diplomas').post(fd).json<{ status: boolean; data: Diploma }>()
    }

    if (res.error.value || !res.data.value?.status) throw new Error('No se pudo guardar el diploma')
    emit('saved', res.data.value.data || form)
    emit('close')
  } catch (err: any) {
    errorMessage.value = err.message || 'Error inesperado al guardar.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="show" class="dm-overlay" @click.self="$emit('close')" role="dialog" aria-modal="true" aria-label="Emitir diploma">
        <div class="dm-card glass-card">

          <!-- ── HEADER ── -->
          <div class="dm-header">
            <div>
              <h2 class="dm-title">{{ mode === 'edit' ? 'Editar diploma' : 'Emitir nuevo diploma' }}</h2>
              <p class="dm-sub">Diseño 1 · Clásico institucional</p>
            </div>
            <button type="button" class="icon-close" @click="$emit('close')" aria-label="Cerrar">
              <X :size="18" />
            </button>
          </div>

          <!-- ── BODY: 2 columnas ── -->
          <div class="dm-body">

            <!-- COLUMNA IZQUIERDA: controles -->
            <div class="dm-form">

              <!-- Período -->
              <fieldset class="form-section">
                <legend class="form-section__legend">Contexto</legend>
                <div class="form-grid-2">
                  <div class="field">
                    <label class="field-label">Período de evaluación</label>
                    <select v-model="selectedGradingPeriodId" class="field-input" @change="handleGradingPeriodChange">
                      <option value="">General / manual</option>
                      <option v-for="gp in gradingPeriods" :key="gp.id" :value="gp.id">{{ gp.name }}</option>
                    </select>
                  </div>
                  <div class="field">
                    <label class="field-label">Fecha de emisión</label>
                    <input type="date" v-model="form.issued_at" class="field-input" />
                  </div>
                </div>
              </fieldset>

              <!-- Contenido -->
              <fieldset class="form-section">
                <legend class="form-section__legend">Contenido del diploma</legend>
                <div class="form-grid-1">
                  <div class="field">
                    <label class="field-label">Institución educativa</label>
                    <input type="text" v-model="form.schoolName" class="field-input" placeholder="Nombre de la institución" />
                  </div>
                  <div class="field">
                    <label class="field-label">Título del reconocimiento</label>
                    <input type="text" v-model="form.title" class="field-input" placeholder="Ej. RECONOCIMIENTO AL MÉRITO ACADÉMICO" />
                  </div>
                </div>
                <div class="form-grid-2" style="margin-top:.85rem">
                  <div class="field">
                    <label class="field-label">Nombre del alumno</label>
                    <input type="text" v-model="form.studentName" class="field-input" />
                  </div>
                  <div class="field">
                    <label class="field-label">Promedio</label>
                    <input type="number" v-model="form.average" min="0" max="10" step="0.1" class="field-input" />
                  </div>
                </div>
              </fieldset>

              <!-- Firma y lugar -->
              <fieldset class="form-section">
                <legend class="form-section__legend">Autoridad y lugar</legend>
                <div class="form-grid-2">
                  <div class="field">
                    <label class="field-label">Nombre autoridad</label>
                    <input type="text" v-model="form.signatureName" class="field-input" />
                  </div>
                  <div class="field">
                    <label class="field-label">Cargo</label>
                    <input type="text" v-model="form.signatureTitle" class="field-input" />
                  </div>
                  <div class="field">
                    <label class="field-label">Lugar de expedición</label>
                    <input type="text" v-model="form.location" class="field-input" />
                  </div>
                </div>
              </fieldset>

              <!-- Archivos -->
              <fieldset class="form-section">
                <legend class="form-section__legend">Recursos visuales</legend>
                <div class="asset-row">
                  <input ref="logoInputRef" type="file" accept="image/*" style="display:none" @change="onLogoSelected" />
                  <input ref="signatureInputRef" type="file" accept="image/*" style="display:none" @change="onSignatureSelected" />

                  <button type="button" class="btn btn-outline btn-sm" @click="logoInputRef?.click()">
                    <Upload :size="13" />
                    {{ form.schoolLogo ? '✓ Logo cargado' : 'Subir logo' }}
                  </button>
                  <button type="button" class="btn btn-outline btn-sm" @click="signatureInputRef?.click()">
                    <Upload :size="13" />
                    {{ form.signatureImage ? '✓ Firma cargada' : 'Subir firma' }}
                  </button>
                </div>
              </fieldset>

              <!-- Error -->
              <p v-if="errorMessage" class="form-alert form-alert--error">{{ errorMessage }}</p>
            </div>

            <!-- COLUMNA DERECHA: preview -->
            <div class="dm-preview-col">
              <p class="preview-eyebrow">Vista previa en tiempo real</p>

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
                      <img v-if="form.schoolLogo" :src="form.schoolLogo" alt="Logo" class="dip-logo-img" />
                      <svg v-else viewBox="0 0 24 24" fill="none" stroke="#C9A84C" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="12" cy="8" r="5"/>
                        <path d="M15.5 13.5 17 22l-5-3-5 3 1.5-8.5"/>
                      </svg>
                    </div>
                    <p class="dip-school">{{ form.schoolName }}</p>
                    <div class="dip-sep">
                      <div class="dip-sep-line"></div>
                      <div class="dip-sep-diamond"></div>
                      <div class="dip-sep-line"></div>
                    </div>
                    <p class="dip-recog-title">{{ form.title }}</p>
                    <p class="dip-period">{{ periodLabel }}</p>
                  </div>

                  <!-- MID: nombre + promedio -->
                  <div class="dip-mid">
                    <p class="dip-grant">Otorga el presente reconocimiento a:</p>
                    <p class="dip-name">{{ form.studentName || 'NOMBRE DEL ALUMNO' }}</p>
                    <div class="dip-name-line"></div>
                    <p class="dip-body-text">Por haber obtenido durante el período el siguiente promedio general:</p>
                    <p class="dip-avg">{{ parseFloat(String(form.average)).toFixed(1) }}</p>
                    <p class="dip-avg-label">Promedio general</p>
                  </div>

                  <!-- BOT: fecha + sello + firma -->
                  <div class="dip-bot">
                    <div class="dip-date">
                      {{ form.location }}<br>{{ formattedDate }}
                    </div>

                    <div class="dip-sello" aria-hidden="true">
                      <span class="dip-sello-text">Sello<br>oficial</span>
                    </div>

                    <div class="dip-sig">
                      <div class="dip-sig-image">
                        <img v-if="form.signatureImage" :src="form.signatureImage" alt="Firma" class="dip-sig-img" />
                        <svg v-else viewBox="0 0 80 24" fill="none" stroke="#0C1E3D" stroke-width="1.2" stroke-linecap="round">
                          <path d="M4 18 Q16 4 22 14 Q26 20 32 8 Q38 0 44 12 Q50 20 58 10 Q64 4 70 14 L76 18"/>
                        </svg>
                      </div>
                      <div class="dip-sig-line"></div>
                      <p class="dip-sig-name">{{ form.signatureName }}</p>
                      <p class="dip-sig-title">{{ form.signatureTitle }}</p>
                    </div>
                  </div>
                </div>
                <!-- ═══ FIN DIPLOMA ═══ -->

                <p class="preview-hint">
                  El PDF se genera al guardar con las proporciones exactas (A4 horizontal)
                </p>
              </div>
            </div>

          </div>

          <!-- ── FOOTER ── -->
          <div class="dm-footer">
            <button type="button" class="btn btn-outline" @click="$emit('close')" :disabled="saving">Cancelar</button>
            <button type="button" class="btn btn-primary" @click="saveDiploma" :disabled="saving">
              <Loader v-if="saving" :size="14" class="spin" />
              <Save v-else :size="14" />
              {{ saving ? 'Guardando…' : 'Guardar y emitir' }}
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
  max-width: 1080px;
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
  display: grid;
  grid-template-columns: 340px 1fr;
  gap: 0;
  flex: 1;
  overflow: hidden;
}

/* ── Form col ── */
.dm-form {
  padding: 1.25rem 1.5rem;
  overflow-y: auto;
  border-right: 1px solid var(--border-default, #C8D8EC);
  display: flex;
  flex-direction: column;
  gap: 0;
}

.form-section { border: none; padding: 0; margin-bottom: 1.25rem; }
.form-section__legend {
  font-size: 10.5px; font-weight: 600; letter-spacing: 1.2px;
  text-transform: uppercase; color: var(--text-muted, #4A6FA5);
  display: block; width: 100%;
  border-bottom: 1px solid var(--border-default, #C8D8EC);
  padding-bottom: 5px; margin-bottom: .75rem;
}

.form-grid-1 { display: flex; flex-direction: column; gap: .7rem; }
.form-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: .7rem; }

.field { display: flex; flex-direction: column; gap: 4px; }
.field-label { font-size: 11.5px; font-weight: 500; color: var(--text-main, #0C1E3D); }
.field-input {
  height: 36px; padding: 0 10px;
  border: 1.5px solid var(--border-default, #C8D8EC);
  border-radius: 8px;
  font-size: 13px; color: var(--text-main, #0C1E3D);
  background: #fff; outline: none; font-family: inherit; width: 100%;
  transition: border-color .18s, box-shadow .18s;
}
.field-input:focus { border-color: #244D8A; box-shadow: 0 0 0 3px rgba(36,77,138,.1); }
select.field-input { appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%234A6FA5' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 9px center; padding-right: 28px; cursor: pointer; }

.asset-row { display: flex; gap: .6rem; flex-wrap: wrap; }

.btn { display: inline-flex; align-items: center; gap: 6px; border: none; border-radius: 8px; font-size: 13px; font-weight: 600; padding: 8px 16px; cursor: pointer; font-family: inherit; transition: background .18s; }
.btn:disabled { opacity: .6; cursor: not-allowed; }
.btn-primary { background: #0C1E3D; color: #fff; }
.btn-primary:hover:not(:disabled) { background: #1A3560; }
.btn-outline { background: transparent; border: 1.5px solid #A8BDD8; color: #0C1E3D; }
.btn-outline:hover:not(:disabled) { background: #EEF2F8; }
.btn-sm { padding: 6px 12px; font-size: 12px; }

.form-alert { display: flex; align-items: center; gap: 8px; font-size: 12.5px; border-radius: 8px; padding: 9px 13px; }
.form-alert--error { background: rgba(179,74,58,.08); color: #B34A3A; }

/* ── Preview col ── */
.dm-preview-col {
  padding: 1.25rem 1.5rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: #EEF2F8;
}

.preview-eyebrow {
  font-size: 10.5px; font-weight: 600; letter-spacing: 1.5px;
  text-transform: uppercase; color: #4A6FA5;
}

.preview-bg {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.preview-hint { font-size: 10.5px; color: #7A9CC5; }

/* ══════════════════════════════════════════════
   DIPLOMA · DISEÑO 1 · CLÁSICO INSTITUCIONAL
══════════════════════════════════════════════ */
.dip {
  background: #FFFFFF;
  border: 3px solid #0C1E3D;
  border-radius: 4px;
  padding: 22px 28px;
  aspect-ratio: 1.41 / 1;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
}

/* Marco interior dorado */
.dip-inner-frame {
  position: absolute;
  inset: 8px;
  border: 1px solid #C9A84C;
  border-radius: 2px;
  pointer-events: none;
  z-index: 0;
}

/* Esquinas ornamentales */
.dip-corner {
  position: absolute;
  width: 22px; height: 22px;
  z-index: 2;
}
.dip-corner--tl { top: 14px; left: 14px; border-top: 2px solid #C9A84C; border-left: 2px solid #C9A84C; }
.dip-corner--tr { top: 14px; right: 14px; border-top: 2px solid #C9A84C; border-right: 2px solid #C9A84C; }
.dip-corner--bl { bottom: 14px; left: 14px; border-bottom: 2px solid #C9A84C; border-left: 2px solid #C9A84C; }
.dip-corner--br { bottom: 14px; right: 14px; border-bottom: 2px solid #C9A84C; border-right: 2px solid #C9A84C; }

/* Marca de agua */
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

/* Contenido (z-index sobre la marca de agua) */
.dip-top, .dip-mid, .dip-bot { position: relative; z-index: 1; }

/* ── TOP ── */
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

/* ── MID ── */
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

/* ── BOT ── */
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

/* ── Animaciones ── */
.spin { animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.fade-enter-active, .fade-leave-active { transition: opacity .22s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

/* ── Dark mode básico ── */
[data-theme="dark"] .dm-card { background: var(--neutral-150, #1c1c1f); }
[data-theme="dark"] .dm-preview-col { background: var(--neutral-100, #161618); }
[data-theme="dark"] .field-input { background: var(--neutral-150, #1c1c1f); border-color: var(--border-default, #2a2a2d); color: var(--text-main, #f4f4f5); }
[data-theme="dark"] .dip { background: #fff; }

/* ── Responsive ── */
@media (max-width: 860px) {
  .dm-body { grid-template-columns: 1fr; }
  .dm-form { border-right: none; border-bottom: 1px solid var(--border-default, #C8D8EC); }
  .form-grid-2 { grid-template-columns: 1fr; }
}
</style>