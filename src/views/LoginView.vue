<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useFetch, useWindowSize } from '@vueuse/core'
import { useAuthStore } from '@/stores/authStore'
import type { Login, SessionData, User } from '@/types/types'

const router = useRouter()
const uas = useAuthStore()

const { width } = useWindowSize()
const esMovil = computed(() => width.value <= 740)

const credentials = ref<Login>({
  login: '',
  password: '',
})

// Estados reactivos
const rol = ref<string>('Padre_de_familia')
const verPass = ref(false)
const loading = ref(false)
const success = ref(false)
const touchedEmail = ref(false)
const touchedPass = ref(false)
const errorMessage = ref<string | null>(null)

const placeholder = computed<string>(() => {
  if (esMovil.value) {
    return rol.value === 'Padre_de_familia' ? 'Usuario' : 'Correo inst.'
  }

  const map: Record<string, string> = {
    Estudiante: 'alumno@institucion.edu.mx',
    Docente: 'docente@institucion.edu.mx',
    Administrador: 'admin@institucion.edu.mx',
    Padre_de_familia: 'Nombre de usuario'
  }
  return map[rol.value] || 'Ingresa tus datos'
})

// Validaciones calculadas
const loginValido = computed<boolean>(() => {
  const esEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(credentials.value.login)
  const esUsername = credentials.value.login.trim().length >= 3 && !/\s/.test(credentials.value.login)
  return esEmail || esUsername
})

const formularioValido = computed<boolean>(() => {
  return loginValido.value && credentials.value.password.length >= 8
})

// Manejo del inicio de sesión
const iniciarSesion = async (): Promise<void> => {
  touchedEmail.value = true
  touchedPass.value = true
  errorMessage.value = null

  console.log('¿Formulario Válido?', formularioValido.value);
  console.log('Datos a enviar:', credentials.value);

  if (!formularioValido.value) return

  loading.value = true

  console.log('--- Iniciando Fetch Nativo ---');

  /*const { data, error, statusCode } = await useFetch('http://127.0.0.1:8000/api/login', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    },
  })
      .post({
        login: credentials.value.login,
        password: credentials.value.password,
        role: rol.value
      })
      .json()*/

  try {
    const response = await fetch('http://127.0.0.1:8000/api/login', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        login: credentials.value.login,
        password: credentials.value.password,
        role: rol.value // Asegúrate de mandar el rol también
      })
    });

    console.log('Respuesta cruda recibida:', response);
    const data = await response.json();
    console.log('Data JSON decodificada:', data);

    loading.value = false;

    if (!response.ok || !data.status) {
      errorMessage.value = data.message || 'Error en las credenciales.';
      return;
    }

    // SI LLEGA AQUÍ, EL FETCH NATIVO FUNCIONÓ.
    // Procedemos con la lógica de Pinia y Redirección que ya tenías:
    const payloadSesion: SessionData = {
      token: data.data.access_token,
      user: data.data.user
    };

    uas.setCredentials(payloadSesion);
    success.value = true;

    const rolUsuario = data.data.user.role.name;
    console.log('Redirigiendo a panel de:', rolUsuario);

    setTimeout(() => {
      if (rolUsuario === 'Administrador') router.push('/admin/dashboard')
      else if (rolUsuario === 'Docente') router.push('/teacher/dashboard')
      else if (rolUsuario === 'Padre_de_familia') router.push('/parent/dashboard')
      else if (rolUsuario === 'Estudiante') router.push('/student/dashboard')
      else router.push('/login')
    }, 1500)

  } catch (err) {
    loading.value = false;
    console.error('Error fatal en Fetch Nativo:', err);
    errorMessage.value = 'No se pudo conectar con el servidor.';
  }
}

  /*loading.value = false

  if (error.value) {
    if (statusCode.value === 401) {
      errorMessage.value = 'Las credenciales introducidas no son correctas.'
    } else if (statusCode.value === 403) {
      errorMessage.value = 'Esta cuenta se encuentra inactiva. Contacte al administrador.'
    } else if (statusCode.value === 422) {
      errorMessage.value = 'Por favor, verifica que los campos cumplan con el formato correcto.'
    } else {
      errorMessage.value = 'Hubo un problema en el servidor. Inténtalo más tarde.'
    }
    return
  }

  if (data.value && data.value.success) {
    const payloadSesion: SessionData = {
      token: data.value.data.access_token,
      user: {
        id: data.value.data.user.id,
        name: data.value.data.user.name,
        lastname: data.value.data.user.lastname,
        username: data.value.data.user.username,
        email: data.value.data.user.email,
        role: {
          id: data.value.data.user.role.id,
          name: data.value.data.user.role.name,
        }
      }
    }

    uas.setCredentials(payloadSesion)
    success.value = true

    const rolUsuario = data.value.data.user.role.name

    setTimeout(() => {
      if (rolUsuario === 'Administrador') router.push('/admin/dashboard')
      else if (rolUsuario === 'Docente') router.push('/teacher/dashboard')
      else if (rolUsuario === 'Padre_de_familia') router.push('/parent/dashboard')
      else if (rolUsuario === 'Estudiante') router.push('/student/dashboard')
      else router.push('/login')
    }, 1500)
  }
}*/
</script>

<template>
  <div class="login-page-wrapper">
    <div v-if="!esMovil" class="panel-left">
      <div class="logo">
        <img src="@/images/campusDigital-negativo.svg" alt="logo" width="300" height="140"/>
      </div>

      <div class="modulos">
        <div class="modulo-pill"><span class="modulo-dot"></span>Avisos generales</div>
        <div class="modulo-pill"><span class="modulo-dot"></span>Galería</div>
        <div class="modulo-pill"><span class="modulo-dot"></span>Publicaciones con valores</div>
        <div class="modulo-pill"><span class="modulo-dot"></span>Deportes</div>
        <div class="modulo-pill"><span class="modulo-dot"></span>Retroalimentación</div>
        <div class="modulo-pill"><span class="modulo-dot"></span>Comunicados</div>
      </div>
    </div>

    <div class="panel-right">
      <div class="login-card">

        <div v-if="!success">
          <div class="oro-bar"></div>
          <h2 class="login-title">Bienvenido de nuevo</h2>
          <p class="login-subtitle">Ingresa tus credenciales institucionales para continuar.</p>

          <p v-if="errorMessage" class="field-error" style="margin-bottom: 20px; font-weight: 500;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            {{ errorMessage }}
          </p>

          <div class="role-tabs">
            <button type="button" class="role-tab" :class="{ active: rol === 'Padre_de_familia' }" @click="rol = 'Padre_de_familia'">Padre de familia</button>
            <button type="button" class="role-tab" :class="{ active: rol === 'Docente' }" @click="rol = 'Docente'">Docente</button>
            <button type="button" class="role-tab" :class="{ active: rol === 'Administrador' }" @click="rol = 'Administrador'">Admin</button>
          </div>

          <div class="field">
            <label class="field-label">Usuario o Correo institucional</label>
            <div class="field-input-wrap">
              <svg class="field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="4" width="20" height="16" rx="3"/><path d="M2 7l10 7 10-7"/>
              </svg>
              <input
                  class="field-input"
                  type="text"
                  v-model="credentials.login"
                  :placeholder="placeholder"
                  autocomplete="username"
                  @blur="touchedEmail = true"
                  :disabled="loading"
              />
            </div>
            <p v-if="touchedEmail && !loginValido" class="field-error">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              Ingresa un usuario o correo institucional válido
            </p>
          </div>

          <div class="field">
            <label class="field-label">Contraseña</label>
            <div class="field-input-wrap">
              <svg class="field-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
              <input
                  class="field-input"
                  :type="verPass ? 'text' : 'password'"
                  v-model="credentials.password"
                  placeholder="••••••••"
                  autocomplete="current-password"
                  @blur="touchedPass = true"
                  style="padding-right: 40px;"
                  :disabled="loading"
              />
              <button class="field-toggle" @click="verPass = !verPass" type="button" :aria-label="verPass ? 'Ocultar contraseña' : 'Ver contraseña'">
                <svg v-if="!verPass" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                </svg>
                <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                  <line x1="1" y1="1" x2="23" y2="23"/>
                </svg>
              </button>
            </div>
            <p v-if="touchedPass && credentials.password.length > 0 && credentials.password.length < 8" class="field-error">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              La contraseña debe tener al menos 8 caracteres
            </p>
          </div>

          <a class="forgot" @click.prevent>¿Olvidaste tu contraseña?</a>

          <button class="btn-primary" @click="iniciarSesion" :disabled="loading">
            <span v-if="loading" class="spinner"></span>
            <template v-else>
              <span class="btn-accent"></span>
              {{ esMovil ? 'Entrar' : 'Entrar a campusDigital' }}
            </template>
          </button>

          <div class="divider-line">
            <span class="divider-text">o continúa con</span>
          </div>

          <button type="button" class="btn-sso" :disabled="loading">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/>
              <rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>
            </svg>
            Acceso institucional SSO
          </button>

          <div class="login-footer">
            ¿Primer acceso? <a href="#">Solicita tu cuenta</a><br>
            <span style="margin-top:6px;display:inline-block;">Al ingresar aceptas los <a href="#">términos de uso</a></span>
          </div>
        </div>

        <div v-else class="success-msg">
          <div class="success-icon">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#C9A84C" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 6L9 17l-5-5"/>
            </svg>
          </div>
          <p class="success-text">¡Bienvenido!</p>
          <p class="success-sub">Redirigiendo a tu panel…</p>
        </div>

      </div>
    </div>
  </div>
</template>

<style scoped>
.login-page-wrapper {
  display: flex;
  width: 100%;
  min-height: 100vh;
  background: #EEF2F8;
  box-sizing: border-box;

  --marino-100: #0C1E3D;
  --marino-200: #1A3560;
  --marino-300: #244D8A;
  --marino-400: #3460A8;
  --marino-500: #4A6FA5;
  --marino-600: #7A9CC5;
  --marino-700: #A8BDD8;
  --marino-800: #C8D8EC;
  --oro-400:    #C9A84C;
  --radius-sm:  6px;
}

.panel-left {
  flex: 1;
  background: var(--marino-100);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 48px 52px;
  position: relative;
  overflow: hidden;
  min-width: 0;
}

.panel-left::before {
  content: '';
  position: absolute;
  bottom: -80px; right: -80px;
  width: 420px; height: 420px;
  border-radius: 50%;
  border: 60px solid rgba(26,53,96,0.5);
  pointer-events: none;
}
.panel-left::after {
  content: '';
  position: absolute;
  top: -60px; left: -60px;
  width: 280px; height: 280px;
  border-radius: 50%;
  border: 40px solid rgba(26,53,96,0.35);
  pointer-events: none;
}

/* ── MODIFICACIÓN DEL LOGO SVG (Medidas nativas sin Tailwind) ── */
.logo {
  display: flex;
  align-items: center;
  position: relative;
  z-index: 1;
}

.hero { position: relative; z-index: 1; text-align: left; }
.hero-eyebrow { font-size: 11px; font-weight: 500; letter-spacing: 2.5px; color: var(--oro-400); text-transform: uppercase; margin-bottom: 18px; }
.hero-heading { font-size: 32px; font-weight: 700; color: white; line-height: 1.25; margin-bottom: 18px; }
.hero-heading em { font-style: normal; color: var(--oro-400); }
.hero-sub { font-size: 15px; color: var(--marino-600); line-height: 1.65; max-width: 340px; }

.modulos { display: flex; flex-wrap: wrap; gap: 8px; position: relative; z-index: 1; }
.modulo-pill { display: flex; align-items: center; gap: 7px; background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.1); border-radius: 20px; padding: 6px 14px; font-size: 12px; color: var(--marino-700); }
.modulo-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--oro-400); flex-shrink: 0; }

.panel-right {
  width: 420px;
  flex-shrink: 0;
  background: #FAF7F0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px 44px;
}

.login-card { width: 100%; max-width: 340px; }
.login-title { font-size: 22px; font-weight: 700; color: var(--marino-100); margin-bottom: 6px; text-align: left;}
.login-subtitle { font-size: 14px; color: var(--marino-500); margin-bottom: 36px; line-height: 1.5; text-align: left;}

.role-tabs { display: flex; gap: 0; background: #EEF2F8; border-radius: var(--radius-sm); padding: 3px; margin-bottom: 28px; }
.role-tab { flex: 1; text-align: center; padding: 7px 0; font-size: 12px; font-weight: 500; border-radius: 4px; cursor: pointer; transition: background 0.2s, color 0.2s; color: var(--marino-500); border: none; background: transparent; }
.role-tab.active { background: var(--marino-100); color: var(--oro-400); }

.field { margin-bottom: 18px; text-align: left; }
.field-label { display: block; font-size: 12px; font-weight: 500; color: var(--marino-200); margin-bottom: 7px; letter-spacing: 0.3px; }
.field-input-wrap { position: relative; }
.field-input { width: 100%; padding: 11px 14px 11px 40px; border: 1.5px solid var(--marino-800); border-radius: var(--radius-sm); font-size: 14px; color: var(--marino-100); background: white; outline: none; transition: border-color 0.18s, box-shadow 0.18s; box-sizing: border-box; }
.field-input::placeholder { color: var(--marino-700); }
.field-input:focus { border-color: var(--marino-400); box-shadow: 0 0 0 3px rgba(52,96,168,0.12); }
.field-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); width: 16px; height: 16px; color: var(--marino-600); pointer-events: none; }
.field-toggle { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); background: none; border: none; cursor: pointer; color: var(--marino-600); padding: 0; display: flex; align-items: center; }

.field-error { font-size: 11px; color: #B04040; margin-top: 5px; display: flex; align-items: center; gap: 4px; }

.forgot { display: block; text-align: right; font-size: 12px; color: var(--marino-500); text-decoration: none; margin-top: -10px; margin-bottom: 24px; transition: color 0.15s; cursor: pointer; }
.forgot:hover { color: var(--marino-300); }

.btn-primary { width: 100%; padding: 13px; background: var(--marino-100); color: white; border: none; border-radius: var(--radius-sm); font-size: 14px; font-weight: 600; cursor: pointer; position: relative; overflow: hidden; transition: background 0.18s; display: flex; align-items: center; justify-content: center; gap: 8px; box-sizing: border-box; }
.btn-primary:hover:not(:disabled) { background: var(--marino-200); }
.btn-primary:active:not(:disabled) { background: var(--marino-300); }
.btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
.btn-primary .btn-accent { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--oro-400); }

.spinner { width: 16px; height: 16px; border: 2px solid rgba(255,255,255,0.3); border-top-color: white; border-radius: 50%; animation: spin 0.7s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.divider-line { display: flex; align-items: center; gap: 12px; margin: 22px 0; }
.divider-line::before, .divider-line::after { content: ''; flex: 1; height: 1px; background: var(--marino-800); }
.divider-text { font-size: 11px; color: var(--marino-700); }

.btn-sso { width: 100%; padding: 11px; background: white; color: var(--marino-200); border: 1.5px solid var(--marino-800); border-radius: var(--radius-sm); font-size: 13px; font-weight: 500; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; transition: border-color 0.15s, background 0.15s; box-sizing: border-box; }
.btn-sso:hover:not(:disabled) { border-color: var(--marino-500); background: #EEF2F8; }
.btn-sso:disabled { opacity: 0.6; cursor: not-allowed; }

.login-footer { margin-top: 28px; text-align: center; font-size: 11px; color: var(--marino-600); line-height: 1.6; }
.login-footer a { color: var(--marino-400); text-decoration: none; }
.oro-bar { height: 3px; background: var(--oro-400); border-radius: 2px; margin-bottom: 32px; width: 40px; }

.success-msg { text-align: center; padding: 20px 0; }
.success-icon { width: 52px; height: 52px; background: #EEF2F8; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px; }
.success-text { font-size: 15px; font-weight: 500; color: var(--marino-100); text-transform: capitalize; }
.success-sub { font-size: 13px; color: var(--marino-500); margin-top: 6px; }

@media (max-width: 740px) {
  .panel-left { display: none; }
  .panel-right { width: 100%; }
}
</style>