<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useApi } from '@/composables/useApi'
import { ChevronRight, Search, Loader, Users, Copy, Check, X, Mail, RefreshCw, KeyRound, Lock, ChevronDown, ChevronUp, Save } from 'lucide-vue-next'
import { FamilyUser } from "@/types/types"
import {useAuthStore} from "@/stores/authStore";

// ── Variables Reactivas ─────────────────────────────────────────────────────
const searchQuery = ref<string>('')
const loadingList = ref<boolean>(false)
const copiedId = ref<number | null>(null)
const familyUsers = ref<FamilyUser[]>([])

// Control del Modal de Credenciales y Restablecimiento
const showCredentialsModal = ref<boolean>(false)
const selectedParent = ref<FamilyUser | null>(null)
const sendingEmail = ref<boolean>(false)
const resettingTemp = ref<boolean>(false)
const settingCustomPass = ref<boolean>(false)
const actionMessage = ref<{ type: 'success' | 'error', text: string } | null>(null)

// Control de UI para desplegar/ocultar el panel de restablecimiento
const showResetPanel = ref<boolean>(false)
const customPassword = ref<string>('')

// ── Estado de la Contraseña del Tutor ────────────────────────────────────────
const hasCustomPassword = computed<boolean>(() => {
  if (!selectedParent.value) return false

  const hasLoggedIn = Boolean(selectedParent.value.has_logged_in)

  const isPasswordChanged = Boolean(
      selectedParent.value.temp_password_plain &&
      selectedParent.value.temp_password_plain !== selectedParent.value.generated_username
  )

  // Ambas condiciones deben cumplirse obligatoriamente
  return hasLoggedIn && isPasswordChanged
})

// ── Filtrado Adaptativo (Toolbar) ──────────────────────────────────────────
const filteredParentUsers = computed<FamilyUser[]>(() => {
  if (!searchQuery.value.trim()) return familyUsers.value
  const query = searchQuery.value.toLowerCase().trim()

  return familyUsers.value.filter(parent => {
    return parent.student.name.toLowerCase().includes(query) ||
        parent.generated_username.toLowerCase().includes(query)
  })
})

// ── Gestión del Modal ───────────────────────────────────────────────────────
function openCredentialsModal(parent: FamilyUser): void {
  selectedParent.value = parent
  actionMessage.value = null
  showResetPanel.value = false
  customPassword.value = ''
  showCredentialsModal.value = true
}

function closeCredentialsModal(): void {
  selectedParent.value = null
  actionMessage.value = null
  showResetPanel.value = false
  customPassword.value = ''
  showCredentialsModal.value = false
}

// ── Acciones de Restablecimiento ──────────────────────────────────────────
async function handleSendResetEmail(): Promise<void> {
  if (!canEdit.value) {
    actionMessage.value = { type: 'error', text: 'No tienes permisos para modificar credenciales de tutores.' }
    return
  }

  if (!selectedParent.value) return
  sendingEmail.value = true
  actionMessage.value = null

  try {
    const { response } = await useApi(`family-users/${selectedParent.value.id}/send-reset-email`).post().json()
    if (response.value?.ok) {
      actionMessage.value = {
        type: 'success',
        text: 'Se ha enviado el enlace de recuperación al correo registrado del tutor.'
      }
    } else {
      actionMessage.value = {
        type: 'error',
        text: 'No se pudo enviar el correo de recuperación. Verifique la configuración.'
      }
    }
  } catch (err) {
    actionMessage.value = {
      type: 'error',
      text: 'Error de conexión al intentar enviar el correo.'
    }
  } finally {
    sendingEmail.value = false
  }
}

async function handleResetToTemp(): Promise<void> {
  if (!canEdit.value) {
    actionMessage.value = { type: 'error', text: 'No tienes permisos para modificar credenciales de tutores.' }
    return
  }

  if (!selectedParent.value) return

  const confirmReset = confirm(`¿Está seguro de restablecer la contraseña a la clave temporal por defecto?`)
  if (!confirmReset) return

  resettingTemp.value = true
  actionMessage.value = null

  try {
    const { data, response } = await useApi(`family-users/${selectedParent.value.id}/reset-temp-password`).post().json()
    if (response.value?.ok && data.value) {
      selectedParent.value.has_logged_in = false

      if (data.value.temp_password_plain) {
        selectedParent.value.temp_password_plain = data.value.temp_password_plain
      }

      showResetPanel.value = false

      actionMessage.value = {
        type: 'success',
        text: 'La contraseña ha sido restablecida con éxito a la contraseña temporal.'
      }
    } else {
      actionMessage.value = {
        type: 'error',
        text: 'Error al restablecer la contraseña.'
      }
    }
  } catch (err) {
    actionMessage.value = {
      type: 'error',
      text: 'Ocurrió un fallo al comunicarse con el servidor.'
    }
  } finally {
    resettingTemp.value = false
  }
}

async function handleSetCustomPassword(): Promise<void> {
  if (!canEdit.value) {
    actionMessage.value = { type: 'error', text: 'No tienes permisos para modificar credenciales de tutores.' }
    return
  }

  if (!selectedParent.value || !customPassword.value.trim()) return

  if (customPassword.value.length < 6) {
    actionMessage.value = {
      type: 'error',
      text: 'La contraseña debe tener al menos 6 caracteres.'
    }
    return
  }

  settingCustomPass.value = true
  actionMessage.value = null

  try {
    const { data, response } = await useApi(`family-users/${selectedParent.value.id}/reset-custom-password`)
        .post({ password: customPassword.value })
        .json()

    if (response.value?.ok && data.value) {
      selectedParent.value.has_logged_in = true
      selectedParent.value.temp_password_plain = customPassword.value
      customPassword.value = ''
      actionMessage.value = {
        type: 'success',
        text: 'La nueva contraseña personalizada se ha asignado correctamente.'
      }
    } else {
      actionMessage.value = {
        type: 'error',
        text: 'No se pudo guardar la nueva contraseña.'
      }
    }
  } catch (err) {
    actionMessage.value = {
      type: 'error',
      text: 'Error al intentar actualizar la contraseña manual.'
    }
  } finally {
    settingCustomPass.value = false
  }
}

// ── Portapapeles y Utilidades compartidas ───────────────────────────────────
async function copyToClipboard(text: string, id: number): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    copiedId.value = id
    setTimeout(() => { if (copiedId.value === id) copiedId.value = null }, 2000)
  } catch (err) {
    console.error('Error al interactuar con el portapapeles', err)
  }
}

// ── Carga de datos desde API ────────────────────────────────────────────────
async function fetchFamilyUsers(): Promise<void> {
  loadingList.value = true
  try {
    const { data } = await useApi('family-users').get().json()
    if (data.value?.status && data.value.data) {
      familyUsers.value = data.value.data
    }
  } catch (e) {
    console.error('Error en la sincronización de cuentas de tutores', e)
  } finally {
    loadingList.value = false
  }
}

onMounted(() => {
  fetchFamilyUsers()
})

// ── Control de Permisos de Docente ─────────────────────────────────────────
const authStore = useAuthStore()
const currentUser = ref<any>(null)

const currentModulePermission = computed(() => {
  const permissions = authStore.session?.user?.permissions || currentUser.value?.permissions
  if (!Array.isArray(permissions)) return null
  return permissions.find(p => p.module_name === 'students')
})

const canCreate = computed(() => {
  const role = authStore.session?.user?.role?.name || authStore.session?.user?.role
  if (role === 'Administrador' || role === 'admin') return true
  return currentModulePermission.value?.can_add ?? false
})

const canEdit = computed(() => {
  const role = authStore.session?.user?.role?.name || authStore.session?.user?.role
  if (role === 'Administrador' || role === 'admin') return true
  return currentModulePermission.value?.can_edit ?? false
})

const canDelete = computed(() => {
  const role = authStore.session?.user?.role?.name || authStore.session?.user?.role
  if (role === 'Administrador' || role === 'admin') return true
  return currentModulePermission.value?.can_delete ?? false
})
</script>

<template>
  <div class="students-page">
    <div class="page-header">
      <div class="page-header__left">
        <p class="page-eyebrow">Control de Accesos</p>
        <h1 class="page-title">Cuentas de Padres de Familia</h1>
      </div>
    </div>

    <div class="list-section">
      <div class="list-toolbar">
        <div class="search-wrap">
          <Search :size="15" class="search-icon" />
          <input
              v-model="searchQuery"
              type="search"
              class="field-input search-input"
              placeholder="Buscar por alumno, grado o usuario..."
              aria-label="Buscar accesos de tutores"
          />
        </div>
        <span class="list-count">
          {{ filteredParentUsers.length }} cuenta{{ filteredParentUsers.length !== 1 ? 's' : '' }} vinculada{{ filteredParentUsers.length !== 1 ? 's' : '' }}
        </span>
      </div>

      <div v-if="loadingList" class="list-state">
        <Loader :size="22" class="spin" />
        <span>Sincronizando cuentas con la base de datos escolar...</span>
      </div>

      <div v-else-if="filteredParentUsers.length === 0" class="list-state">
        <p v-if="searchQuery">Sin resultados de búsqueda para "<strong>{{ searchQuery }}</strong>"</p>
        <p v-else>No hay usuarios de padres registrados. Se generan automáticamente al inscribir un alumno.</p>
      </div>

      <div v-else class="table-wrap">
        <table class="students-table">
          <thead>
          <tr>
            <th>Alumno Asociado</th>
            <th>Grado y Sección</th>
            <th>Usuario Generado</th>
            <th>Estado de Acceso</th>
            <th class="td-action-header"><span class="sr-only">Acciones</span></th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="p in filteredParentUsers" :key="p.id" class="table-row">
            <td class="td-name">
              <img
                  v-if="p.student.photo_url"
                  :src="p.student.photo_url"
                  :alt="p.student.name"
                  class="student-table-avatar"
              />
              <span v-else class="student-avatar">
                <Users :size="13" />
              </span>
              {{ p.student.lastname }} {{ p.student.name }}
            </td>
            <td>
              <div class="group-meta">
                <span class="group-text">{{ p.student.groups?.full_group}}</span>
                <span class="level-subtext">{{ p.student.groups?.educational_level.name }}</span>
              </div>
            </td>
            <td>
                <span class="field-input--mono" style="font-size: 13.5px; font-weight: 600; color: var(--navy-300);">
                  {{ p.generated_username }}
                </span>
            </td>
            <td>
                <span :class="p.has_logged_in ? 'diploma-file-status' : 'level-subtext'">
                  {{ p.has_logged_in ? '✓ Cuenta Activa (Ya ingresó)' : '● Credencial sin activar' }}
                </span>
            </td>
            <td class="td-action">
              <div class="actions-wrapper">
                <button
                    class="row-action btn-ghost"
                    type="button"
                    title="Ver Credenciales para Compartir"
                    @click="openCredentialsModal(p)"
                >
                  <ChevronRight :size="16" />
                </button>
              </div>
            </td>
          </tr>
          </tbody>
        </table>
      </div>
    </div>

    <Transition name="fade">
      <div v-if="showCredentialsModal" class="modal-overlay" @click.self="closeCredentialsModal">
        <div class="modal-card glass-card">
          <div class="modal-header">
            <div class="modal-student-identity">
              <img
                  v-if="selectedParent?.student.photo_url"
                  :src="selectedParent.student.photo_url"
                  :alt="selectedParent.student.name"
                  class="modal-big-avatar-img"
              />
              <div v-else class="big-avatar">
                <Users :size="20" />
              </div>

              <div>
                <h2 class="modal-title">Ficha de Accesos Internos</h2>
                <p class="modal-subtitle">Credenciales listas para envío a tutores</p>
              </div>
            </div>
            <button class="icon-close btn-ghost" type="button" @click="closeCredentialsModal">
              <X :size="18" />
            </button>
          </div>

          <div class="modal-body" v-if="selectedParent">
            <div v-if="actionMessage" :class="['alert-message', actionMessage.type]">
              {{ actionMessage.text }}
            </div>

            <p class="section-notice diploma-uploader-card">
               NOTA: Para cambios en la información básico del usuario padre, favor de realizarlos desde el alumno vinculado.
            </p>

            <div class="form-grid" style="grid-template-columns: 1fr; gap: 1.25rem;">
              <div class="form-grid" style="grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; margin-bottom: 0.5rem;">
                <div class="field">
                  <label class="field-label">Nombre Completo</label>
                  <input type="text" :value="selectedParent.full_name" class="field-input" readonly />
                </div>

                <div class="field">
                  <label class="field-label">Correo</label>
                  <input type="text" :value="selectedParent.email" class="field-input" readonly />
                </div>
              </div>

              <div class="form-grid" style="grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; margin-bottom: 0.5rem;">
                <div class="field">
                  <label class="field-label">Estudiante Inscrito</label>
                  <input type="text" :value="selectedParent.student.full_name" class="field-input" readonly />
                </div>

                <div class="field">
                  <label class="field-label">Grado / Grupo Asignado</label>
                  <input type="text" :value="selectedParent.student.groups?.full_group" class="field-input" readonly />
                </div>
              </div>

              <p class="section-notice" style="margin-top: 1rem; margin-bottom: 0.2rem;">
                Los accesos de padres se asignan de forma automática para simplificar el flujo del sistema. Puedes copiar la información de manera individual o el formato preparado.
              </p>

              <div class="diploma-uploader-card">
                <label class="field-label" style="display: block; margin-bottom: 0.75rem; font-weight: 600;">Credenciales de la cuenta</label>
                <div class="form-grid" style="grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem;">
                  <div class="field">
                    <label class="field-label">Usuario</label>
                    <div style="display: flex; gap: 4px;">
                      <input type="text" :value="selectedParent.generated_username" class="field-input field-input--mono" readonly />
                      <button
                          type="button"
                          class="row-action btn-ghost"
                          style="height: 40px; width: 40px; border: 1.5px solid var(--border-default); border-radius: var(--radius-md);"
                          @click="copyToClipboard(selectedParent.generated_username, 1)"
                      >
                        <Check v-if="copiedId === 1" :size="14" style="color: var(--success);" />
                        <Copy v-else :size="14" />
                      </button>
                    </div>
                  </div>

                  <div class="field">
                    <label class="field-label">
                      {{ selectedParent.has_logged_in ? 'Contraseña Actual' : 'Contraseña Temporal' }}
                    </label>
                    <div style="display: flex; gap: 4px;">
                      <input
                          type="text"
                          :value="selectedParent.has_logged_in ? '••••••••' : selectedParent.temp_password_plain"
                          class="field-input field-input--mono"
                          readonly
                      />

                      <button
                          v-if="!selectedParent.has_logged_in"
                          type="button"
                          class="row-action btn-ghost"
                          style="height: 40px; width: 40px; border: 1.5px solid var(--border-default); border-radius: var(--radius-md);"
                          @click="copyToClipboard(selectedParent.temp_password_plain, 2)"
                      >
                        <Check v-if="copiedId === 2" :size="14" style="color: var(--success);" />
                        <Copy v-else :size="14" />
                      </button>
                      <div
                          v-else
                          class="encrypted-badge"
                          title="Contraseña personalizada por el usuario"
                      >
                        <Lock :size="14" />
                      </div>
                    </div>
                  </div>
                </div>

                <div class="diploma-file-row" style="margin-top: 1.25rem; justify-content: space-between; align-items: center;">
                  <span class="level-subtext">
                    {{ selectedParent.has_logged_in
                      ? 'La contraseña ha sido modificada por el tutor. Por seguridad no es visible.'
                      : 'La contraseña inicial coincide por defecto con su respectiva nomenclatura.'
                    }}
                  </span>

                  <button
                      v-if="!selectedParent.has_logged_in"
                      type="button"
                      class="btn btn-outline"
                      style="font-size: 11px; height: 34px; padding: 0 12px;"
                      @click="copyToClipboard(`Estimado padre de familia de ${selectedParent.student.name}, sus datos de acceso escolar son:\nUsuario: ${selectedParent.generated_username}\nContraseña: ${selectedParent.temp_password_plain}`, 3)"
                  >
                    <span v-if="copiedId === 3" style="color: var(--success); font-weight: 600;">¡Texto Copiado!</span>
                    <span v-else>Copiar Plantilla de Mensaje</span>
                  </button>
                </div>
              </div>

              <div v-if="hasCustomPassword" class="toggle-reset-wrapper">
                <button
                    type="button"
                    class="btn-toggle-reset"
                    @click="showResetPanel = !showResetPanel"
                >
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <KeyRound :size="15" />
                    <span>Restablecer o Cambiar Contraseña</span>
                  </div>
                  <ChevronUp v-if="showResetPanel" :size="16" />
                  <ChevronDown v-else :size="16" />
                </button>
              </div>

              <!-- Bloque Desplegable de Opciones de Restablecimiento -->
              <Transition name="fade">
                <div v-if="hasCustomPassword && showResetPanel && canEdit" class="reset-options-box">
                  <!-- Opción 1: Asignar Contraseña Personalizada Directa -->
                  <div class="custom-password-section">
                    <label class="field-label" style="font-weight: 600;">Establecer Nueva Contraseña Manual</label>
                    <div class="custom-pass-input-wrap">
                      <input
                          v-model="customPassword"
                          type="text"
                          class="field-input field-input--mono"
                          placeholder="Escriba la nueva contraseña..."
                          :disabled="settingCustomPass"
                      />
                      <button
                          type="button"
                          class="btn-save-custom"
                          :disabled="!customPassword.trim() || settingCustomPass"
                          @click="handleSetCustomPassword"
                      >
                        <Loader v-if="settingCustomPass" :size="14" class="spin" />
                        <Save v-else :size="14" />
                        <span>Guardar Clave</span>
                      </button>
                    </div>
                  </div>

                  <div class="reset-divider">
                    <span>o elige una opción automatizada</span>
                  </div>

                  <div class="reset-buttons-grid">
                    <!-- Opción 2: Enviar Correo de Restablecimiento -->
                    <button
                        type="button"
                        class="btn-reset-option"
                        :disabled="sendingEmail || resettingTemp || settingCustomPass"
                        @click="handleSendResetEmail"
                    >
                      <Mail :size="16" />
                      <div class="btn-text-wrap">
                        <span class="btn-title">Enviar correo de restablecimiento</span>
                        <span class="btn-sub">El tutor recibirá un enlace para cambiar su clave</span>
                      </div>
                      <Loader v-if="sendingEmail" :size="14" class="spin" />
                    </button>

                    <!-- Opción 3: Restablecer a Contraseña Temporal Inicial -->
                    <button
                        type="button"
                        class="btn-reset-option warning"
                        :disabled="sendingEmail || resettingTemp || settingCustomPass"
                        @click="handleResetToTemp"
                    >
                      <RefreshCw :size="16" />
                      <div class="btn-text-wrap">
                        <span class="btn-title">Restablecer a Clave Temporal Inicial</span>
                        <span class="btn-sub">Reinicia el acceso a la contraseña generada por defecto</span>
                      </div>
                      <Loader v-if="resettingTemp" :size="14" class="spin" />
                    </button>
                  </div>
                </div>
              </Transition>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-outline" @click="closeCredentialsModal">Cerrar Ventana</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.personal-section-container {
  display: flex;
  gap: 2rem;
  flex-wrap: wrap;
}

.fields-column {
  flex: 1;
  min-width: 250px;
}
.photo-upload-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 160px;
  margin: 0 auto;
}

.photo-preview-wrapper {
  position: relative;
  width: 110px;
  height: 110px;
  border-radius: 50%;
  border: 2px dashed var(--border-default);
  cursor: pointer;
  overflow: hidden;
  background: var(--neutral-100);
  transition: border-color .18s, transform .15s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.photo-preview-wrapper:hover {
  border-color: var(--navy-300);
  transform: scale(1.02);
}

.avatar-preview-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 11px;
  color: var(--text-muted);
}

.placeholder-icon {
  color: var(--border-strong);
  margin-bottom: 4px;
}

.btn-remove-photo {
  border: none;
  background: transparent;
  color: var(--error);
  font-size: 11px;
  cursor: pointer;
}

.student-table-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.modal-big-avatar-img {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  object-fit: cover;
}

.photo-edit-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(15, 23, 42, 0.4);
  color: #fff;
  opacity: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: opacity 0.2s;
}

.photo-preview-wrapper:hover .photo-edit-overlay {
  opacity: 1;
}

.diploma-uploader-card {
  border: 1px dashed var(--border-default);
  padding: 1.25rem;
  border-radius: var(--radius-md);
  background: var(--neutral-50, #fcfcfc);
}

.diploma-file-row {
  display: flex;
  gap: 1rem;
  margin-top: 10px;
  flex-wrap: wrap;
}

.diploma-file-status {
  margin: 1px 0 0;
  font-size: 11px;
  color: var(--success);
  font-weight: 500;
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
  color: var(--text-muted);
  margin: 0 0 4px;
}
.page-title {
  font-size: 1.6rem;
  font-weight: 700;
  color: var(--text-main);
  margin: 0;
  letter-spacing: -0.4px;
}

.icon-close {
  width: 32px;
  height: 32px;
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  cursor: pointer;
  border: none;
  color: var(--text-muted);
  background: transparent;
  transition: background .18s, color .18s;
}
.icon-close:hover {
  background: var(--error-soft);
  color: var(--error);
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem 1.25rem;
}
@media (min-width: 768px) {
  .form-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.field-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-main);
}

.field-input {
  height: 40px;
  padding: 0 12px;
  border: 1.5px solid var(--border-default);
  border-radius: var(--radius-md);
  font-size: 13.5px;
  color: var(--text-main);
  background: var(--neutral-100);
  outline: none;
  transition: border-color .18s, box-shadow .18s;
  width: 100%;
  font-family: inherit;
}
.field-input:focus {
  border-color: var(--navy-300);
  box-shadow: 0 0 0 3px rgba(36, 77, 138, 0.1);
}

.field-input--mono {
  font-family: 'SF Mono', 'Fira Code', monospace;
  letter-spacing: .5px;
}
select.field-input {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%234A6FA5' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  padding-right: 32px;
  cursor: pointer;
}

.list-section {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.list-toolbar {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}
.search-wrap {
  position: relative;
  flex: 1;
  min-width: 200px;
  max-width: 360px;
}
.search-icon {
  position: absolute;
  left: 11px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted);
  pointer-events: none;
}
.search-input {
  padding-left: 34px;
  height: 38px;
  font-size: 13px;
}
.list-count {
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
  margin-left: auto;
}

.list-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 3rem 1rem;
  border: 1px dashed var(--border-default);
  border-radius: var(--radius-lg);
  color: var(--text-muted);
  font-size: 14px;
}
.table-wrap {
  overflow-x: auto;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-default);
  background: var(--bg-card-glass);
  backdrop-filter: blur(12px);
}
.students-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
}
.students-table thead tr {
  border-bottom: 1px solid var(--border-default);
}
.students-table th {
  text-align: left;
  padding: 11px 16px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.8px;
  text-transform: uppercase;
  color: var(--text-muted);
  white-space: nowrap;
}
.table-row {
  border-bottom: 1px solid var(--border-default);
  transition: background .15s;
}
.table-row:last-child {
  border-bottom: none;
}
.table-row:hover {
  background: var(--primary-soft);
}
.students-table td {
  padding: 12px 16px;
  color: var(--text-main);
  vertical-align: middle;
}
.td-name {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 500;
  white-space: nowrap;
}
.student-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--primary-soft);
  color: var(--primary);
  font-size: 11px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  text-transform: uppercase;
}

.spin {
  animation: spin .8s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}
.td-action {
  width: 90px;
  text-align: center;
  padding: 8px 16px !important;
}
.td-action-header {
  text-align: center !important;
  width: 90px;
}
.actions-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.group-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.group-text {
  font-weight: 600;
  color: var(--text-main);
}
.level-subtext {
  font-size: 11px;
  color: var(--text-muted);
}
.row-action {
  width: 30px;
  height: 30px;
  border-radius: var(--radius-sm);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  cursor: pointer;
  color: var(--text-muted);
  background: transparent;
  transition: background .15s, color .15s;
}
.row-action:hover:has(svg[data-lucide="pencil"]) {
  background: var(--primary-soft);
  color: var(--primary);
}
.row-action:hover:has(svg[data-lucide="chevron-right"]) {
  background: var(--neutral-200, #f1f5f9);
  color: var(--text-main);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0,0,0,0);
  border: 0;
}

/* ── ESTILOS EXCLUSIVOS DEL MODAL ── */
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
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-default);
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.15);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.modal-header {
  padding: 1.5rem;
  border-bottom: 1px solid var(--border-default);
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}
.modal-student-identity {
  display: flex;
  align-items: center;
  gap: 14px;
}
.big-avatar {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: var(--navy-300, #244d8a);
  color: #fff;
  font-weight: 700;
  font-size: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-transform: uppercase;
}
.modal-title {
  margin: 0;
  font-size: 1.3rem;
  font-weight: 700;
  color: var(--text-main);
}
.modal-subtitle {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--text-muted);
}
.modal-body {
  padding: 1.5rem;
  max-height: 420px;
  overflow-y: auto;
}
.section-notice {
  font-size: 12.5px;
  color: var(--text-muted);
  margin-top: 0;
  margin-bottom: 1.25rem;
  line-height: 1.4;
}
.modal-footer {
  padding: 1rem 1.5rem;
  border-top: 1px solid var(--border-default);
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  background: var(--neutral-100, #f8fafc);
}

.encrypted-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-md);
  background: var(--neutral-100);
  border: 1.5px solid var(--border-default);
  color: var(--text-muted);
}

.alert-message {
  padding: 0.75rem 1rem;
  border-radius: var(--radius-md);
  font-size: 12.5px;
  margin-bottom: 1rem;
  display: flex;
  align-items: center;
}
.alert-message.success {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #166534;
}
.alert-message.error {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
}

/* ── BOTÓN TOGGLE DE RESTABLECIMIENTO ── */
.toggle-reset-wrapper {
  margin-top: 0.5rem;
}

.btn-toggle-reset {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  border: 1.5px dashed var(--border-default);
  background: #fff;
  color: var(--text-main);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.18s, border-color 0.18s;
}

.btn-toggle-reset:hover {
  background: var(--neutral-50, #fcfcfc);
  border-color: var(--navy-300, #244d8a);
}

/* ── OPCIONES DE RESTABLECIMIENTO ── */
.reset-options-box {
  border: 1px solid var(--border-default);
  background: var(--neutral-50, #fcfcfc);
  border-radius: var(--radius-md);
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.custom-password-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.custom-pass-input-wrap {
  display: flex;
  gap: 8px;
}

.btn-save-custom {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 14px;
  height: 40px;
  background: var(--navy-300, #244d8a);
  color: #fff;
  border: none;
  border-radius: var(--radius-md);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: opacity 0.18s;
}

.btn-save-custom:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.reset-divider {
  display: flex;
  align-items: center;
  text-align: center;
  color: var(--text-muted);
  font-size: 11px;
}

.reset-divider::before,
.reset-divider::after {
  content: '';
  flex: 1;
  border-bottom: 1px solid var(--border-default);
}

.reset-divider span {
  padding: 0 8px;
}

.reset-buttons-grid {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.btn-reset-option {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  border: 1.5px solid var(--border-default);
  background: #fff;
  cursor: pointer;
  transition: background 0.18s, border-color 0.18s;
  text-align: left;
}

.btn-reset-option:hover:not(:disabled) {
  background: var(--neutral-100, #f8fafc);
  border-color: var(--navy-300, #244d8a);
}

.btn-reset-option.warning:hover:not(:disabled) {
  background: #fff7ed;
  border-color: #f97316;
}

.btn-reset-option:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-text-wrap {
  display: flex;
  flex-direction: column;
  flex: 1;
}

.btn-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-main);
}

.btn-sub {
  font-size: 11px;
  color: var(--text-muted);
}

/* Transiciones */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>