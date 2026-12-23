import { useSyncExternalStore } from 'react';
import { get, set } from 'idb-keyval';
import { claimKey, getLocalUser, onLocalUserChange } from '../../lib/localUser';
import type { CellEdits } from './excel/xlsx';
import type { SessionTime } from './timer';

/**
 * Datos de Entreno guardados solo en este dispositivo (IndexedDB), sin pasar por la API y separados por usuario.
 * El Excel de la rutina (importado o creado en la app) es la fuente de verdad: se guarda el original y las celdas cambiadas,
 * y lo registrado se escribe en su columna "Pesos - Repeticiones - @".
 */

export type SetEntry = { weightKg: number | null; reps: string; rpe: number | null; done: boolean; hint?: string; /** Momento (ms) en que se marcó hecha, para el tiempo entre series. */ doneAt?: number | undefined };
export type ExerciseLog = { sets: SetEntry[]; note: string; customText: string | null };
export type SessionState = {
  status: 'in_progress' | 'done';
  /** Fecha en que se entrenó (YYYY-MM-DD). */
  performedOn: string | null;
  /** Borrador mientras está en curso, por fila del Excel. Al finalizar se escribe en el Excel y se borra. */
  draft?: Record<number, ExerciseLog>;
  /** Ajuste por recuperación aplicado. Guarda las series previas para deshacerlo y para no heredar el peso rebajado. */
  adjusted?: Adjustment;
  /** Inicio del cronómetro (ms). */
  startedAt?: number;
  /** Duración y media entre series, al terminar. */
  time?: SessionTime;
};
export type Adjustment = { level: 'ajusta' | 'suave'; before: Record<number, ExerciseLog> };

export type StoredBlock = {
  id: string;
  fileName: string;
  importedAt: string;
  original: Uint8Array;
  /** Celdas cambiadas respecto al original (registro y ediciones a mano). */
  edits: CellEdits;
  /** Lunes (o el día que sea) de la primera semana del bloque. */
  startDate: string;
  /** 7 posiciones, lunes = 0: índice de día del plan o null = descanso. */
  schedule: (number | null)[];
  subtitles: Record<number, string>;
  /** Clave `${semana}:${día}`. */
  sessions: Record<string, SessionState>;
};

export type Supplement = {
  id: string;
  name: string;
  emoji: string;
  dose: string;
  /** Hora del recordatorio diario ("HH:MM", hora local) o vacío si no avisa. Se replica en la API para el push. */
  reminder?: string | null;
};

export type TrainingData = {
  version: 1;
  blocks: StoredBlock[];
  activeId: string | null;
  supplements: Supplement[];
  /** Día (YYYY-MM-DD) → ids de suplementos tomados. */
  intakes: Record<string, string[]>;
};

export const TRAINING_KEY = 'nysos/entreno/v1';
const KEY = TRAINING_KEY;

const empty = (): TrainingData => ({ version: 1, blocks: [], activeId: null, supplements: [], intakes: {} });

type State = { status: 'loading' } | { status: 'ready'; data: TrainingData } | { status: 'error'; message: string };

let state: State = { status: 'loading' };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
let saving: Promise<unknown> = Promise.resolve();
/** Clave de IndexedDB del usuario cargado. */
let dataKey = KEY;

/** Carga los datos del usuario actual. Si cambia mientras tanto, manda la última carga. */
async function load() {
  const userId = getLocalUser();
  const stale = () => userId !== getLocalUser();
  state = { status: 'loading' };
  emit();
  try {
    await saving;
    const key = await claimKey(KEY, userId);
    const stored = await get<TrainingData>(key);
    if (stale()) return;
    dataKey = key;
    state = { status: 'ready', data: stored?.version === 1 ? { ...empty(), ...stored } : empty() };
    // Pide al navegador que no borre estos datos por falta de espacio (Safari los purga si no).
    void navigator.storage?.persist?.().catch(() => {});
  } catch {
    if (stale()) return;
    state = { status: 'error', message: 'No se puede abrir el almacenamiento del navegador (¿modo privado?).' };
  }
  emit();
}

if (typeof indexedDB !== 'undefined') {
  void load();
  onLocalUserChange(() => void load());
}

/** Aplica un cambio y lo guarda en IndexedDB (las escrituras se encadenan en orden). */
export function update(fn: (d: TrainingData) => TrainingData) {
  if (state.status !== 'ready') return;
  const data = fn(state.data);
  const key = dataKey;
  state = { status: 'ready', data };
  emit();
  saving = saving.then(() => set(key, data)).catch(() => alert('No se ha podido guardar en el dispositivo (¿almacenamiento lleno?).'));
}

export function updateBlock(id: string, fn: (b: StoredBlock) => StoredBlock) {
  update((d) => ({ ...d, blocks: d.blocks.map((b) => (b.id === id ? fn(b) : b)) }));
}

export const sessionKey = (week: number, day: number) => `${week}:${day}`;

/** Suscripción fuera de React (p. ej. para replicar los recordatorios en la API). */
export function subscribeTraining(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
export const getTrainingState = () => state;

export function useTrainingStore(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export const activeBlock = (d: TrainingData) => d.blocks.find((b) => b.id === d.activeId) ?? d.blocks.at(-1) ?? null;
