<script setup lang="ts">
import { ref } from 'vue'
import { sendPasswordResetEmail } from 'firebase/auth'
import { auth } from '@/firebase/config'
import { Mail, ArrowLeft, Loader, CheckCircle2, AlertCircle } from 'lucide-vue-next'

const email = ref<string>('')
const loading = ref<boolean>(false)
const errorMessage = ref<string | null>(null)
const successMessage = ref<string | null>(null)

async function handleResetPassword(): Promise<void> {
  if (!email.value.trim()) return

  loading.value = true
  errorMessage.value = null
  successMessage.value = null

  try {
    // 🟢 Envío del correo de restablecimiento desde Firebase
    await sendPasswordResetEmail(auth, email.value.trim(), {
      // URL a la que se redirigirá tras cambiar la contraseña
      url: window.location.origin + '/login',
    })

    successMessage.value = 'Se ha enviado un enlace de recuperación a tu correo electrónico. Por favor, revisa tu bandeja de entrada o spam.'
    email.value = ''
  } catch (error: any) {
    switch (error.code) {
      case 'auth/user-not-found':
        errorMessage.value = 'No existe ninguna cuenta vinculada a este correo electrónico.'
        break
      case 'auth/invalid-email':
        errorMessage.value = 'El formato del correo electrónico no es válido.'
        break
      case 'auth/too-many-requests':
        errorMessage.value = 'Demasiados intentos. Inténtalo de nuevo más tarde.'
        break
      default:
        errorMessage.value = 'Ocurrió un error al intentar enviar el correo. Inténtalo nuevamente.'
        break
    }
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="auth-container">
    <div class="auth-card glass-card">
      <div class="auth-header">
        <h1 class="auth-title">¿Olvidaste tu contraseña?</h1>
        <p class="auth-subtitle">
          Ingresa tu correo electrónico registrado y te enviaremos las instrucciones para restablecerla.
        </p>
      </div>

      <!-- Alerta de Éxito -->
      <div v-if="successMessage" class="alert-box success">
        <CheckCircle2 :size="18" class="alert-icon" />
        <span>{{ successMessage }}</span>
      </div>

      <!-- Alerta de Error -->
      <div v-if="errorMessage" class="alert-box error">
        <AlertCircle :size="18" class="alert-icon" />
        <span>{{ errorMessage }}</span>
      </div>

      <form @submit.prevent="handleResetPassword" class="auth-form">
        <div class="field">
          <label for="email" class="field-label">Correo Electrónico</label>
          <div class="input-wrap">
            <Mail :size="16" class="input-icon" />
            <input
                id="email"
                v-model="email"
                type="email"
                required
                placeholder="ejemplo@escuela.com"
                class="field-input"
                :disabled="loading"
            />
          </div>
        </div>

        <button type="submit" class="btn-submit" :disabled="loading || !email">
          <Loader v-if="loading" :size="16" class="spin" />
          <span v-else>Enviar Enlace de Recuperación</span>
        </button>
      </form>

      <div class="auth-footer">
        <router-link to="/login" class="back-link">
          <ArrowLeft :size="15" />
          <span>Volver al inicio de sesión</span>
        </router-link>
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-container {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  background: var(--neutral-100, #f8fafc);
}

.auth-card {
  width: 100%;
  max-width: 420px;
  background: #ffffff;
  border-radius: var(--radius-lg, 12px);
  border: 1px solid var(--border-default, #e2e8f0);
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05);
  padding: 2rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.auth-header {
  text-align: center;
}

.auth-title {
  font-size: 1.4rem;
  font-weight: 700;
  color: var(--text-main, #0f172a);
  margin: 0 0 0.5rem;
}

.auth-subtitle {
  font-size: 13px;
  color: var(--text-muted, #64748b);
  margin: 0;
  line-height: 1.4;
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-main, #0f172a);
}

.input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.input-icon {
  position: absolute;
  left: 12px;
  color: var(--text-muted, #94a3b8);
  pointer-events: none;
}

.field-input {
  width: 100%;
  height: 42px;
  padding: 0 12px 0 38px;
  border: 1.5px solid var(--border-default, #cbd5e1);
  border-radius: var(--radius-md, 8px);
  font-size: 13.5px;
  outline: none;
  transition: border-color 0.18s, box-shadow 0.18s;
}

.field-input:focus {
  border-color: var(--navy-300, #244d8a);
  box-shadow: 0 0 0 3px rgba(36, 77, 138, 0.1);
}

.btn-submit {
  height: 42px;
  width: 100%;
  border-radius: var(--radius-md, 8px);
  background: var(--navy-300, #244d8a);
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 600;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: background 0.18s;
}

.btn-submit:hover:not(:disabled) {
  background: var(--navy-400, #1d3e70);
}

.btn-submit:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.alert-box {
  padding: 0.75rem 1rem;
  border-radius: var(--radius-md, 8px);
  font-size: 12.5px;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  line-height: 1.4;
}

.alert-box.success {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #166534;
}

.alert-box.error {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
}

.alert-icon {
  flex-shrink: 0;
  margin-top: 1px;
}

.auth-footer {
  display: flex;
  justify-content: center;
  padding-top: 0.5rem;
  border-top: 1px solid var(--border-default, #f1f5f9);
}

.back-link {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-muted, #64748b);
  text-decoration: none;
  transition: color 0.15s;
}

.back-link:hover {
  color: var(--navy-300, #244d8a);
}

.spin {
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>