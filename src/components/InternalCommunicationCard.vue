<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Calendar, Megaphone, Clock, MapPin, Users,
  ChevronDown, ChevronUp, AlertCircle, CheckCircle2,
  XCircle, Clock3, Trash2
} from 'lucide-vue-next'
import type { InternalComunication } from '@/types/types'

const props = defineProps<{
  communication: InternalComunication
  showStatusBadge?: boolean
}>()

const isRecipientsOpen = ref(false)

function toggleRecipients() {
  isRecipientsOpen.value = !isRecipientsOpen.value
}

function formatDate(isoString: string | null): string {
  if (!isoString) return '—'
  const date = new Date(isoString)
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

// Configuración visual por categoría
const badgeConfig = computed(() => {
  switch (props.communication.category) {
    case 'meeting':
      return { label: 'Reunión', icon: Calendar, class: 'badge-meeting' }
    case 'general_announcement':
    default:
      return { label: 'Aviso General', icon: Megaphone, class: 'badge-announcement' }
  }
})

// Configuración visual por estatus
const statusBadgeConfig = computed(() => {
  switch (props.communication.status) {
    case 'published':
      return { label: 'Publicado', icon: CheckCircle2, class: 'status-badge--published' }
    case 'scheduled':
      return { label: 'Programado', icon: Clock, class: 'status-badge--scheduled' }
    case 'draft':
      return { label: 'Borrador', icon: Clock3, class: 'status-badge--draft' }
    case 'rescheduled':
      return { label: 'Reprogramado', icon: AlertCircle, class: 'status-badge--rescheduled' }
    case 'cancelled':
      return { label: 'Cancelado', icon: XCircle, class: 'status-badge--cancelled' }
    case 'deleted':
      return { label: 'Eliminado', icon: Trash2, class: 'status-badge--deleted' }
    default:
      return { label: props.communication.status || 'Estado', icon: AlertCircle, class: 'status-badge--default' }
  }
})

const creatorInitial = computed(() => {
  return props.communication.created_by?.name?.charAt(0) || 'U'
})
</script>

<template>
  <article class="comm-card" :class="{ 'comm-card--deleted': communication.status === 'deleted' }">
    <header class="comm-card__header">
      <div class="comm-card__badges-group">
        <span :class="['comm-card__badge', badgeConfig.class]">
          <component :is="badgeConfig.icon" :size="13" />
          {{ badgeConfig.label }}
        </span>
        <span
            v-if="showStatusBadge"
            :class="['comm-card__status-badge', statusBadgeConfig.class]"
        >
          <component :is="statusBadgeConfig.icon" :size="12" />
          {{ statusBadgeConfig.label }}
        </span>
      </div>

      <span class="comm-card__created-at">
        {{ formatDate(communication.created_at) }}
      </span>
    </header>

    <div class="comm-card__body">
      <h3 class="comm-card__title">{{ communication.title }}</h3>
      <p class="comm-card__description">{{ communication.description }}</p>

      <div v-if="communication.event_date || communication.location" class="comm-card__event-box">
        <div v-if="communication.event_date" class="comm-card__meta-item">
          <Clock :size="13" class="meta-icon" />
          <span>{{ formatDate(communication.event_date) }}</span>
        </div>
        <div v-if="communication.location" class="comm-card__meta-item">
          <MapPin :size="13" class="meta-icon" />
          <span>{{ communication.location }}</span>
        </div>
      </div>
    </div>

    <footer class="comm-card__footer">
      <div class="comm-card__author">
        <div class="student-avatar">
          {{ creatorInitial }}
        </div>
        <div class="group-meta">
          <span class="group-text">
            {{ communication.created_by?.name }} {{ communication.created_by?.lastname }}
          </span>
          <span class="level-subtext">Publicado por</span>
        </div>
      </div>

      <div class="comm-card__recipients-wrapper" title="Destinatarios">
        <button
            type="button"
            class="comm-card__recipients-btn"
            @click="toggleRecipients"
            :aria-expanded="isRecipientsOpen"
            title="Ver destinatarios"
        >
          <Users :size="14" />
          <span>{{ communication.recipients?.length ? communication.recipients.length : 'Todos' }}</span>
          <component :is="isRecipientsOpen ? ChevronUp : ChevronDown" :size="14" class="chevron-icon" />
        </button>

        <!-- Lista desplegable de destinatarios -->
        <transition name="fade-slide">
          <div v-if="isRecipientsOpen" class="comm-card__recipients-dropdown">
            <div class="dropdown-header">
              <span>Destinatarios</span>
            </div>

            <ul v-if="communication.recipients && communication.recipients.length > 0" class="recipients-list">
              <li v-for="recipient in communication.recipients" :key="recipient.id" class="recipient-item">
                <div class="recipient-avatar">
                  {{ recipient.name?.charAt(0) || 'U' }}
                </div>
                <span class="recipient-name">
                  {{ recipient.name }} {{ recipient.lastname || '' }}
                </span>
              </li>
            </ul>

            <div v-else class="recipients-empty">
              <span>Dirigido a todos los docentes/usuarios</span>
            </div>
          </div>
        </transition>
      </div>
    </footer>
  </article>
</template>

<style scoped>
.comm-card {
  width: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg-card-glass, rgba(255, 255, 255, 0.85));
  backdrop-filter: blur(12px);
  border: 1px solid var(--border-default, #D8E2ED);
  border-radius: var(--radius-lg, 12px);
  padding: 1.25rem 1.5rem;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
  box-sizing: border-box;
}

.comm-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(12, 30, 61, 0.08);
  border-color: #4A6FA5;
}

.comm-card--deleted {
  opacity: 0.65;
  background: rgba(248, 250, 252, 0.7);
}

/* Header & Badges */
.comm-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.85rem;
}

.comm-card__badges-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.comm-card__badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  font-size: 11px;
  font-weight: 600;
  border-radius: 6px;
}

.badge-meeting {
  background-color: #E0F2FE;
  color: #0369A1;
}

.badge-announcement {
  background-color: #FEF3C7;
  color: #B45309;
}

/* Status Badges */
.comm-card__status-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  font-size: 10.5px;
  font-weight: 600;
  border-radius: 6px;
  border: 1px solid transparent;
}

.status-badge--published {
  background-color: #DCFCE7;
  color: #15803D;
  border-color: #BBF7D0;
}

.status-badge--draft {
  background-color: #F1F5F9;
  color: #475569;
  border-color: #E2E8F0;
}

.status-badge--scheduled {
  background-color: #E0F2FE;
  color: #0369A1;
  border-color: #BAE6FD;
}

.status-badge--rescheduled {
  background-color: #FFEDD5;
  color: #C2410C;
  border-color: #FED7AA;
}

.status-badge--cancelled {
  background-color: #FEE2E2;
  color: #B91C1C;
  border-color: #FECACA;
}

.status-badge--deleted {
  background-color: #F3F4F6;
  color: #6B7280;
  border-color: #E5E7EB;
}

.comm-card__created-at {
  font-size: 11px;
  color: var(--text-muted, #64748B);
}

/* Body */
.comm-card__body {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  flex-grow: 1;
}

.comm-card__title {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--text-main, #0C1E3D);
  margin: 0;
  line-height: 1.35;
}

.comm-card__description {
  font-size: 13.5px;
  color: var(--text-muted, #475569);
  margin: 0.25rem 0 0.75rem;
  line-height: 1.5;
  width: 100%;
}

/* Event Details */
.comm-card__event-box {
  display: flex;
  align-items: center;
  gap: 1.5rem;
  padding: 10px 14px;
  background-color: #F4F7FA;
  border-radius: 8px;
  margin-top: 0.5rem;
  border: 1px solid rgba(216, 226, 237, 0.6);
  width: fit-content;
}

.comm-card__meta-item {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 500;
  color: #0C1E3D;
}

.meta-icon {
  color: #4A6FA5;
}

/* Footer */
.comm-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 1.25rem;
  padding-top: 0.85rem;
  border-top: 1px solid var(--border-default, #E2E8F0);
}

.comm-card__author {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* Recipients Dropdown Wrapper */
.comm-card__recipients-wrapper {
  position: relative;
}

.comm-card__recipients-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted, #64748B);
  background: #F4F7FA;
  padding: 5px 10px;
  border-radius: 6px;
  border: 1px solid rgba(216, 226, 237, 0.8);
  cursor: pointer;
  transition: background-color 0.2s, border-color 0.2s, color 0.2s;
}

.comm-card__recipients-btn:hover {
  background: #E2E8F0;
  color: var(--text-main, #0C1E3D);
}

.chevron-icon {
  color: #4A6FA5;
  margin-left: 2px;
}

.comm-card__recipients-dropdown {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  width: 220px;
  max-height: 200px;
  overflow-y: auto;
  background: #FFFFFF;
  border: 1px solid var(--border-default, #D8E2ED);
  border-radius: 8px;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
  padding: 8px;
  z-index: 50;
}

.dropdown-header {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--text-muted, #64748B);
  padding: 4px 8px 6px;
  border-bottom: 1px solid #F1F5F9;
  margin-bottom: 4px;
}

.recipients-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.recipient-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 6px;
  border-radius: 4px;
  transition: background 0.15s;
}

.recipient-item:hover {
  background: #F8FAFC;
}

.recipient-avatar {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #E0E7FF;
  color: #3730A3;
  font-size: 10px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  text-transform: uppercase;
}

.recipient-name {
  font-size: 12px;
  color: var(--text-main, #0C1E3D);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.recipients-empty {
  font-size: 12px;
  color: var(--text-muted, #64748B);
  padding: 8px;
  text-align: center;
  font-style: italic;
}

.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.fade-slide-enter-from,
.fade-slide-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

.student-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--primary-soft, #E2E8F0);
  color: var(--primary, #2563EB);
  font-size: 11px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  text-transform: uppercase;
}

.group-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.group-text {
  font-weight: 600;
  font-size: 13px;
  color: var(--text-main, #0C1E3D);
}

.level-subtext {
  font-size: 11px;
  color: var(--text-muted, #64748B);
}
</style>