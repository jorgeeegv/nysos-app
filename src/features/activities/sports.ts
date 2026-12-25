import { Activity, Bike, Dumbbell, Flower2, Footprints, HeartPulse, Mountain, Rabbit, Sailboat, Trophy, Volleyball, WavesLadder, Zap, type LucideIcon } from 'lucide-react';
import type { Sport } from '../training/store';

type SportInfo = {
  label: string;
  icon: LucideIcon;
  /** Tipos de sesión habituales, como atajo. */
  focus: readonly string[];
  /** Cómo se lee la velocidad; null si la distancia no dice nada en este deporte. */
  speed: 'km' | '100m' | '500m' | 'kmh' | null;
  cadence?: string;
};

/** Mismos deportes que la API (nysos-api src/modules/integrations/activities/types.ts), en el orden en que se ofrecen. */
export const SPORT_INFO: Record<Sport, SportInfo> = {
  running: { label: 'Correr', icon: Rabbit, focus: ['Rodaje suave', 'Tirada larga', 'Tempo', 'Series'], speed: 'km', cadence: 'ppm' },
  swimming: { label: 'Natación', icon: WavesLadder, focus: ['Técnica', 'Fondo', 'Series', 'Aguas abiertas'], speed: '100m', cadence: 'brazadas/min' },
  cycling: { label: 'Ciclismo', icon: Bike, focus: ['Suave', 'Fondo', 'Puertos', 'Rodillo'], speed: 'kmh', cadence: 'rpm' },
  strength: { label: 'Fuerza', icon: Dumbbell, focus: ['Cuerpo completo', 'Tren superior', 'Tren inferior', 'Core'], speed: null },
  walking: { label: 'Caminar', icon: Footprints, focus: ['Paseo', 'Ritmo vivo', 'Cinta'], speed: 'km', cadence: 'ppm' },
  hiking: { label: 'Senderismo', icon: Mountain, focus: ['Ruta corta', 'Ruta larga'], speed: 'km' },
  cardio: { label: 'HIIT y cardio', icon: Zap, focus: ['HIIT', 'Circuito', 'Comba'], speed: null },
  mobility: { label: 'Yoga y movilidad', icon: Flower2, focus: ['Yoga', 'Pilates', 'Estiramientos'], speed: null },
  rowing: { label: 'Remo', icon: Sailboat, focus: ['Suave', 'Series'], speed: '500m' },
  elliptical: { label: 'Elíptica y escaleras', icon: HeartPulse, focus: ['Suave', 'Intervalos'], speed: null },
  racket: { label: 'Pádel y raqueta', icon: Volleyball, focus: ['Pádel', 'Tenis', 'Clase'], speed: null },
  team: { label: 'Deporte de equipo', icon: Trophy, focus: ['Partido', 'Entreno'], speed: null },
  other: { label: 'Otra', icon: Activity, focus: [], speed: 'kmh' },
};

export const SPORT_IDS = Object.keys(SPORT_INFO) as Sport[];
/** Un deporte que esta versión aún no conoce (la app en caché puede ir por detrás de la API) se enseña como «Otra». */
export const sportInfo = (s: Sport): SportInfo => SPORT_INFO[s] ?? SPORT_INFO.other;
