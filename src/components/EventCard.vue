<script setup lang="ts">
import { computed } from 'vue'
import type { EventItem } from '@/types/types'
import { Calendar, Building2, Bus, Bell, Image as ImageIcon } from 'lucide-vue-next'

const props = defineProps<{
  item: EventItem
}>()

const emit = defineEmits<{
  (e: 'edit', item: EventItem): void
}>()

const statusConfig = computed(() => {
  const configs: Record<string, { label: string; class: string }> = {
    scheduled: { label: 'Programado', class: 'badge-primary' },
    rescheduled: { label: 'Reprogramado', class: 'badge-warning' },
    cancelled: { label: 'Cancelado', class: 'badge-danger' },
    completed: { label: 'Finalizado', class: 'badge-secondary' }
  }
  return configs[props.item.status] || { label: props.item.status, class: 'badge-secondary' }
})

function formatDate(dateStr: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return d.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}
</script>

<template>
  <div class="card-item-wrapper">
    <div :class="['event-card', { 'event-card--cancelled': item.status === 'cancelled' }]">

      <div v-if="item.status === 'cancelled'" class="status-stamp stamp-cancelled">
        CANCELADO
      </div>

      <div class="event-card__header">
        <span class="location-badge">
          <Building2 v-if="item.location_type === 'inside'" :size="14" />
          <Bus v-else :size="14" />
          {{ item.location_type === 'inside' ? 'Dentro del colegio' : 'Fuera del colegio' }}
        </span>

        <span :class="['status-badge', statusConfig.class]">
          {{ statusConfig.label }}
        </span>
      </div>

      <h3 class="event-card__title">{{ item.title }}</h3>
      <p class="event-card__date" style="margin-bottom: 1rem">
        <Calendar :size="13" /> {{ formatDate(item.event_date) }}
      </p>

      <div class="event-card__meta">
        <span v-if="item.reminder_days_before" class="meta-tag meta-tag--reminder">
          <Bell :size="12" /> Recordatorio: {{ item.reminder_days_before }} día(s) antes
        </span>
        <span v-if="item.gallery?.id" class="meta-tag meta-tag--gallery">
          <ImageIcon :size="12" /> Galería adjunta
        </span>
      </div>
    </div>

    <!-- Botón / Overlay de Edición -->
    <div class="card-edit-overlay">
      <button type="button" class="btn-edit-card" @click="emit('edit', item)">
        <span>Editar</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.card-item-wrapper {
  position: relative;
  display: flex;
  flex-direction: column;
}

.event-card {
  position: relative;
  background: #ffffff;
  border-radius: 12px;
  padding: 1.25rem;
  border: 1px solid #d8e2ed;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.03);
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow: hidden;
}

.event-card--cancelled {
  opacity: 0.75;
  background: #fef2f2;
}

.event-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.location-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #2563eb;
  background: #eef2f8;
  padding: 4px 10px;
  border-radius: 20px;
}

.status-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
  text-transform: uppercase;
  letter-spacing: 0.3px;
  white-space: nowrap;
}

.badge-primary { background: #e0f2fe; color: #0369a1; }
.badge-warning { background: #fef3c7; color: #d97706; }
.badge-danger  { background: #fee2e2; color: #dc2626; }
.badge-secondary { background: #e2e8f0; color: #64748b; }

.event-card__title {
  font-size: 1.1rem;
  font-weight: 700;
  color: #0c1e3d;
  margin: 4px 0 0;
}

.event-card__date {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #4a6fa5;
  margin: 0;
}

.event-card__desc {
  font-size: 13px;
  color: #475569;
  margin: 4px 0;
  line-height: 1.4;
}

.event-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 6px;
}

.meta-tag {
  font-size: 11.5px;
  background: #f1f5f9;
  color: #334155;
  padding: 3px 8px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.meta-tag--reminder { background: #fef3c7; color: #92400e; }
.meta-tag--gallery { background: #e0e7ff; color: #3730a3; }

.status-stamp {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%) rotate(-15deg);
  font-size: 1.8rem;
  font-weight: 900;
  padding: 6px 18px;
  border-radius: 12px;
  pointer-events: none;
  z-index: 5;
  letter-spacing: 2px;
}

.stamp-cancelled {
  color: #ef4444;
  border: 4px solid #ef4444;
  background: rgba(255, 255, 255, 0.9);
  box-shadow: 0 4px 15px rgba(239, 68, 68, 0.2);
}

.card-edit-overlay {
  display: flex;
  justify-content: flex-end;
  margin-top: -10px;
  padding-right: 12px;
  z-index: 2;
}

.btn-edit-card {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 600;
  border-radius: 6px;
  border: 1.5px solid #D8E2ED;
  background-color: #FFFFFF;
  color: #0C1E3D;
  cursor: pointer;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  transition: all 0.2s ease;
}

.btn-edit-card:hover {
  border-color: #2563EB;
  background-color: #2563EB;
  color: #FFFFFF;
}
</style>