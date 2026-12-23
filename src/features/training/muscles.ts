import { exerciseKey } from './excel/notation';

/** De más concreto a más general: gana la primera regla que encaja (CURL FEMORAL antes que CURL). */
const RULES: [string, RegExp][] = [
  ['Pierna', /FEMORAL|CUADRICEPS|GEMELO|TALON|SOLEO|SENTADILLA|SQUAT|PRENSA|ZANCADA|LUNGE|BULGARA|HACK|HIP THRUST|GLUTEO|ADUCTOR|ABDUCTOR|PESO MUERTO|RUMANO|DEADLIFT|LEG|STEP UP/],
  ['Core', /PLANCHA|PLANK|CRUNCH|ABDOMINAL|\bABS\b|PALLOF|RUSSIAN|ELEVACION(ES)? DE PIERNA|RUEDA/],
  ['Tríceps', /TRICEPS|FRANCES|PATADA|SKULL/],
  ['Bíceps', /BICEPS|CURL|MARTILLO|PREDICADOR/],
  ['Hombro', /HOMBRO|MILITAR|LATERAL|ARNOLD|PAJARO|FACE PULL|MENTON|DELTOIDE|FRONTAL|OVERHEAD/],
  ['Espalda', /ESPALDA|REMO|JALON|DOMINADA|PULL|DORSAL|TRAPECIO|ENCOGIMIENTO|HIPEREXTENSION/],
  ['Pecho', /PECHO|PECTORAL|PRESS|APERTURA|CRUCE|FONDO|DIPS|FLEXION/],
];

/** Grupos principales de un día a partir de los nombres, para los Excel que no lo indican. Vacío si no reconoce ninguno. */
export function guessGroups(names: string[]): string {
  const count = new Map<string, number>();
  for (const n of names) {
    const key = exerciseKey(n);
    const g = RULES.find(([, re]) => re.test(key))?.[0];
    if (g) count.set(g, (count.get(g) ?? 0) + 1);
  }
  const upper = ['Hombro', 'Espalda', 'Pecho'].filter((g) => count.has(g)).length;
  if (count.has('Pierna') && upper >= 2) return 'Cuerpo completo';
  const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([g]) => g);
  return top.length === 2 ? `${top[0]} y ${top[1]!.toLowerCase()}` : (top[0] ?? '');
}
