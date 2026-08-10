<script setup lang="ts">
import { computed } from 'vue'
import { Calendar, Tag, Heart, Users, Image as ImageIcon, Pencil, FileText } from 'lucide-vue-next'
import { Post } from "@/types/types"

const props = defineProps<{
  item: Post
}>()

const emit = defineEmits<{
  (e: 'edit', item: Post): void
}>()

function formatDate(dateStr: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return d.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
}

const valueTagName = computed(() => {
  if (!props.item.value_tag) return null
  return typeof props.item.value_tag === 'object' ? props.item.value_tag.name : props.item.value_tag
})

const emotionTagName = computed(() => {
  if (!props.item.emotion_tag) return null
  return typeof props.item.emotion_tag === 'object' ? props.item.emotion_tag.name : props.item.emotion_tag
})

const studentCount = computed(() => props.item.tagged_students?.length ?? 0)
</script>

<template>
  <div class="post-row" @click="emit('edit', item)">
    <div class="row-icon">
      <FileText :size="16" />
    </div>

    <div class="row-main">
      <div class="row-title-line" style="gap: 0.7rem;">
        <h3 class="row-title">{{ item.title }}</h3>
        <span v-if="valueTagName" class="tag-chip tag-chip--value">
          <Tag :size="11" /> {{ valueTagName }}
        </span>
        <span v-if="emotionTagName" class="tag-chip tag-chip--emotion">
          <Heart :size="11" /> {{ emotionTagName }}
        </span>
      </div>

      <div class="row-meta" style="margin-top: 1rem">
        <span class="meta-item">
          <Calendar :size="12" /> {{ formatDate(item.created_at) }}
        </span>
        <span class="meta-item">{{ item.author?.name || 'Administración' }}</span>
        <span v-if="studentCount > 0" class="meta-item">
          <Users :size="12" /> {{ studentCount }} alumno{{ studentCount > 1 ? 's' : '' }}
        </span>
        <span v-if="item.gallery?.id" class="meta-item">
          <ImageIcon :size="12" /> Galería
        </span>
      </div>
    </div>

    <button type="button" class="btn-edit-row" @click.stop="emit('edit', item)">
      <Pencil :size="13" />
      <span>Editar</span>
    </button>
  </div>
</template>

<style scoped>
.post-row {
  display: flex;
  align-items: center;
  gap: 14px;
  background: #ffffff;
  border-radius: 10px;
  border: 1px solid #d8e2ed;
  padding: 0.85rem 1rem;
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.1s ease;
}

.post-row:hover {
  border-color: #4a6fa5;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}

.row-icon {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  background: #eef2f8;
  color: #2563eb;
  display: flex;
  align-items: center;
  justify-content: center;
}

.row-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.row-title-line {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.row-title {
  font-size: 14px;
  font-weight: 700;
  color: #0c1e3d;
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 320px;
}

.tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 20px;
  white-space: nowrap;
}

.tag-chip--value {
  background: #dcfce7;
  color: #15803d;
}

.tag-chip--emotion {
  background: #fee2e2;
  color: #b91c1c;
}

.row-meta {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #64748b;
  white-space: nowrap;
}

.btn-edit-row {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 600;
  border-radius: 6px;
  border: 1.5px solid #d8e2ed;
  background-color: #ffffff;
  color: #0c1e3d;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-edit-row:hover {
  border-color: #2563eb;
  background-color: #2563eb;
  color: #ffffff;
}

@media (max-width: 640px) {
  .row-title {
    max-width: 160px;
  }
  .row-meta {
    gap: 8px;
  }
}
</style>