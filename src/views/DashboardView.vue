<template>
  <div class="bento-container">

    <div class="welcome-banner">
      <h2>Buenos días, Administrador</h2>
      <p>Estado general de los módulos interactivos para la jornada escolar de hoy.</p>
    </div>

    <div class="bento-grid">

      <div class="bento-card col-span-2 highlight-card" @click="navigate('honor-roll')">
        <div class="card-header-icon bg-amber">
          <Award class="icon-svg text-amber" />
        </div>
        <div class="card-info">
          <h3>Cuadro de Honor</h3>
          <p>Consulta expedientes de alumnos destacados, insignias digitales y diplomas emitidos.</p>
        </div>
        <div class="badge-count">Destacado</div>
      </div>

      <div class="bento-card" @click="navigate('sports')">
        <div class="card-header-icon bg-emerald">
          <Trophy class="icon-svg text-emerald" />
        </div>
        <div class="card-info">
          <h3>Deportes</h3>
          <p>Torneos, roles de juego y estadísticas atléticas.</p>
        </div>
      </div>

      <div class="bento-card row-span-2 special-mural-card" @click="navigate('posts')">
        <div class="card-header-icon bg-blue">
          <LayoutDashboard class="icon-svg text-blue" />
        </div>
        <div class="card-info">
          <h3>Muro Escolar</h3>
          <p>Espacio social interactivo. Monitorea publicaciones y avisos de la comunidad estudiantil.</p>
        </div>
        <div class="mural-preview-lines">
          <div class="line"></div>
          <div class="line short"></div>
        </div>
      </div>

      <div class="bento-card" @click="navigate('official-comunications')">
        <div class="card-header-icon bg-purple">
          <Megaphone class="icon-svg text-purple" />
        </div>
        <div class="card-info">
          <h3>Comunicado Oficial</h3>
          <p>Circulares administrativas de dirección general.</p>
        </div>
      </div>

      <div class="bento-card" @click="navigate('galleries')">
        <div class="card-header-icon bg-teal">
          <Image class="icon-svg text-teal" />
        </div>
        <div class="card-info">
          <h3>Galería</h3>
          <p>Álbumes fotográficos históricos y de eventos.</p>
        </div>
      </div>

      <div class="bento-card" @click="navigate('school-calendar')">
        <div class="card-header-icon bg-zinc">
          <Calendar class="icon-svg text-zinc" />
        </div>
        <div class="card-info">
          <h3>Calendario</h3>
          <p>Ciclo: eventos, evaluaciones y días festivos.</p>
        </div>
      </div>

      <div class="bento-card col-span-2" @click="navigate('tasks')">
        <div>
          <div class="card-info">
            <h3>Comunicados Internos</h3>
            <p>Coordina avisos del personal docente.</p>
          </div>
          <div class="split-icons">
            <FileText class="split-svg" />
            <FolderHeart class="split-svg" />
          </div>
        </div>
      </div>

    </div>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router';
import {
  Award, Trophy, LayoutDashboard, Megaphone,
  Image, Calendar, FolderHeart, Radio, FileText
} from 'lucide-vue-next';

const router = useRouter();

const navigate = (routeName) => {
  router.push({ name: routeName });
};
</script>

<style scoped>
.bento-container {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  padding-bottom: 1rem;
}

.welcome-banner h2 {
  font-size: 1.3rem;
  font-weight: 700;
  color: #171717;
  margin: 0;
  letter-spacing: -0.03em;
}

.welcome-banner p {
  font-size: 0.8rem;
  color: #737373;
  margin: 0.15rem 0 0 0;
}

/* Malla por defecto (Móviles y Tablets verticales) */
.bento-grid {
  display: grid;
  grid-template-columns: repeat(1, minmax(0, 1fr));
  gap: 0.85rem;
}

/* Distribución optimizada para Laptop (Pantallas de 1024px en adelante) */
@media (min-width: 1024px) {
  .bento-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr)); /* Subimos a 4 columnas */
    grid-auto-rows: 140px; /* Controlamos la altura estricta de las filas */
  }
  .col-span-2 { grid-column: span 2 / span 2; }
  .row-span-2 { grid-row: span 2 / span 2; }
}

/* Tarjeta Estilo Bento */
.bento-card {
  position: relative;
  background-color: #ffffff;
  border: 1px solid #e5e5e5;
  border-radius: 1rem;
  padding: 1.25rem;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: space-between; /* Mantiene el icono arriba y el texto abajo */
  overflow: hidden;
  transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), border-color 0.2s ease;
}

.bento-card:hover {
  transform: scale(0.985);
  border-color: #a3a3a3;
}

/* Cabeceras de tarjeta compactas */
.card-header-icon {
  width: 2.2rem;
  height: 2.2rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.icon-svg {
  width: 1.1rem;
  height: 1.1rem;
}

/* Colores Neutros Modernos */
.bg-amber { background-color: #fffbab; } .text-amber { color: #b45309; }
.bg-rose { background-color: #ffe4e6; } .text-rose { color: #e11d48; }
.bg-emerald { background-color: #d1fae5; } .text-emerald { color: #047857; }
.bg-blue { background-color: #dbeafe; } .text-blue { color: #1d4ed8; }
.bg-purple { background-color: #f3e8ff; } .text-purple { color: #6b21a8; }
.bg-teal { background-color: #ccfbf1; } .text-teal { color: #0f766e; }
.bg-zinc { background-color: #f5f5f5; } .text-zinc { color: #404040; }

/* Ajustes de textos para pantallas cortas */
.card-info h3 {
  font-size: 0.9rem;
  font-weight: 600;
  color: #171717;
  margin: 0 0 0.2rem 0;
}

.card-info p {
  font-size: 0.75rem;
  color: #737373;
  line-height: 1.35;
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2; /* No permite que el texto rompa el diseño vertical */
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* Detalles específicos de las tarjetas */
.highlight-card { background: linear-gradient(135deg, #ffffff, #fdfbf7); }

.badge-count {
  position: absolute;
  top: 1.25rem;
  right: 1.25rem;
  font-size: 0.65rem;
  font-weight: 600;
  background-color: #fef3c7;
  color: #d97706;
  padding: 0.15rem 0.4rem;
  border-radius: 0.35rem;
}

.live-card { border-color: #fca5a5; }

.live-pulse-container {
  position: absolute;
  top: 1.25rem;
  right: 1.25rem;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 0.85rem;
  height: 0.85rem;
}

.pulse-center { width: 0.35rem; height: 0.35rem; background-color: #ef4444; border-radius: 50%; }
.pulse-ring { position: absolute; width: 100%; height: 100%; background-color: #ef4444; border-radius: 50%; animation: bentoPing 1.2s infinite; }

.special-mural-card { justify-content: flex-start; gap: 1rem; }
@media (min-width: 1024px) { .special-mural-card .card-info { margin-top: auto; } }

.mural-preview-lines { display: flex; flex-direction: column; gap: 0.35rem; width: 100%; margin-top: 0.25rem; }
.mural-preview-lines .line { height: 4px; background-color: #f5f5f5; border-radius: 2px; width: 100%; }
.mural-preview-lines .line.short { width: 55%; }

/* Tarjeta inferior horizontal */
.combined-card { background-color: #171717; color: #ffffff; border: none; justify-content: center; }
.combined-card .card-info-split h3 { color: #ffffff; }
.combined-card .card-info-split p { color: #a3a3a3; }
.card-info-split { display: flex; justify-content: space-between; align-items: center; width: 100%; }
.split-desc { max-width: 85%; }
.split-icons { display: flex; gap: 0.5rem; color: #262626; }
.split-svg { width: 1.75rem; height: 1.75rem; }

@keyframes bentoPing { 75%, 100% { transform: scale(2.3); opacity: 0; } }
</style>