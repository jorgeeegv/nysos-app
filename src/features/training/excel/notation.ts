/**
 * Notación de entrenos usada en los Excel del entrenador.
 *
 * Pauta (columna "SERIES X REPETICIONES"):
 *   4x10            4 series de 10
 *   2x8x55          2 series de 8 con 55 kg
 *   5x15-12-10-8-8  5 series con esas repeticiones
 *   1x8-10          1 serie en rango 8-10
 *   60x6            1 serie de 6 con 60 kg (el primer número > MAX_SETS es un peso)
 *   60xrpe 9        1 serie con 60 kg hasta RPE 9
 *   55x6 @7         la @ aplica el RPE a las series del token anterior
 *
 * Registro (columna "Pesos - Repeticiones - @"):
 *   60x6@7 55x8x8 @6 · nota      peso x reps [x reps...] [@rpe], varias @ seguidas = una por serie
 *   PCx12                         peso corporal
 *   S1: ...\nS2: ...              una línea por semana del bloque
 */

export type SetEntry = {
  weightKg: number | null;
  /** Texto para admitir rest-pause ("10+3"). */
  reps: string;
  rpe: number | null;
  done: boolean;
  /** Pista de la pauta cuando no fija las repeticiones (rango "8-10", "RPE 9"). */
  hint?: string;
};

export type ParsedLog = { sets: SetEntry[]; note: string };

/** Por encima de este número, el primer factor de "AxB" se interpreta como kilos y no como series. */
export const MAX_SETS = 6;
const NUM = String.raw`\d+(?:[.,]\d+)?`;
export const NOTE_SEPARATOR = ' · ';

const toNum = (s: string) => Number(s.replace(',', '.'));
export const fmtNum = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
const isSetCount = (s: string) => /^\d+$/.test(s) && Number(s) >= 1 && Number(s) <= MAX_SETS;

/** Normaliza: minúsculas, × y * como x, sin espacios alrededor de x ni detrás de @ o "rpe". */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[×*]/g, 'x')
    .replace(/rpe\s*/g, 'rpe')
    .replace(/@\s+/g, '@')
    .replace(/\s*x\s*/g, 'x')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Convierte la pauta de una semana en series vacías listas para registrar. */
export function prescriptionToSets(prescription: string, defaultRpe: number | null): SetEntry[] {
  const out: SetEntry[] = [];
  let last: SetEntry[] = [];
  const add = (weight: string | null, reps: string, hint?: string, rpe: number | null = null) =>
    out.push({ weightKg: weight ? toNum(weight) : null, reps, rpe, done: false, ...(hint ? { hint } : {}) });

  for (const token of normalize(prescription).split(' ').filter(Boolean)) {
    const before = out.length;
    let m: RegExpExecArray | null;
    if ((m = new RegExp(`^(${NUM})xrpe(${NUM})$`).exec(token))) {
      add(m[1]!, '', `RPE ${fmtNum(toNum(m[2]!))}`, toNum(m[2]!));
    } else if ((m = /^(\d+)x(\d+(?:-\d+)+)$/.exec(token))) {
      const reps = m[2]!.split('-');
      const isRange = reps.length === 2 && Number(reps[0]) < Number(reps[1]);
      if (isSetCount(m[1]!) && reps.length === Number(m[1]) && !isRange) reps.forEach((r) => add(null, r));
      else if (isSetCount(m[1]!) && reps.length === 2) for (let i = 0; i < Number(m[1]); i++) add(null, '', `${reps[0]}-${reps[1]}`);
      else add(m[1]!, '', m[2]!);
    } else if ((m = new RegExp(`^(${NUM})x(\\d+)x(${NUM})$`).exec(token))) {
      if (isSetCount(m[1]!)) for (let i = 0; i < Number(m[1]); i++) add(m[3]!, m[2]!);
      else {
        add(m[1]!, m[2]!);
        add(m[1]!, m[3]!);
      }
    } else if ((m = new RegExp(`^(${NUM})x(\\d+)$`).exec(token))) {
      if (isSetCount(m[1]!)) for (let i = 0; i < Number(m[1]); i++) add(null, m[2]!);
      else add(m[1]!, m[2]!);
    } else if ((m = new RegExp(`^(${NUM})((?:x\\d+){3,})$`).exec(token))) {
      for (const r of m[2]!.split('x').slice(1)) add(m[1]!, r);
    } else if ((m = new RegExp(`^@(${NUM})$`).exec(token))) {
      last.forEach((s) => (s.rpe = toNum(m![1]!)));
    }
    if (out.length > before) last = out.slice(before);
  }
  if (defaultRpe != null) for (const s of out) s.rpe ??= defaultRpe;
  return out;
}

/** Lee lo registrado en una semana. Devuelve null si el texto no sigue la notación (se conserva como texto libre). */
export function parseLog(text: string): ParsedLog | null {
  const [head = '', ...rest] = text.split(NOTE_SEPARATOR);
  const note = rest.join(NOTE_SEPARATOR).trim();
  const tokens = normalize(head).split(' ').filter(Boolean);
  if (!tokens.length) return null;

  const sets: SetEntry[] = [];
  let group: SetEntry[] = [];
  let rpes: number[] = [];
  const flush = () => {
    if (!group.length) return;
    if (rpes.length === 1) group.forEach((s) => (s.rpe = rpes[0]!));
    else if (rpes.length > 1) group.forEach((s, i) => (s.rpe = rpes[Math.min(i, rpes.length - 1)]!));
    sets.push(...group);
    group = [];
    rpes = [];
  };

  for (const token of tokens) {
    let m: RegExpExecArray | null;
    if ((m = new RegExp(`^(${NUM}|pc)?((?:x\\d+(?:\\+\\d+)?)+)(?:@(${NUM}))?$`).exec(token))) {
      flush();
      const weight = m[1] && m[1] !== 'pc' ? toNum(m[1]) : null;
      const rpe = m[3] ? toNum(m[3]) : null;
      group = m[2]!
        .split('x')
        .slice(1)
        .map((reps) => ({ weightKg: weight, reps, rpe, done: true }));
    } else if ((m = new RegExp(`^@(${NUM})$`).exec(token)) && group.length) {
      rpes.push(toNum(m[1]!));
    } else {
      return null;
    }
  }
  flush();
  return sets.length ? { sets, note } : null;
}

/** "60x6 @7 55x8x8 @6": agrupa series seguidas con el mismo peso y RPE. */
export function formatSets(sets: Pick<SetEntry, 'weightKg' | 'reps' | 'rpe'>[]): string {
  const parts: string[] = [];
  let i = 0;
  while (i < sets.length) {
    const s = sets[i]!;
    const reps = [s.reps.trim() || '?'];
    let j = i + 1;
    while (j < sets.length && sets[j]!.weightKg === s.weightKg && sets[j]!.rpe === s.rpe) reps.push(sets[j++]!.reps.trim() || '?');
    parts.push(`${s.weightKg == null ? 'PC' : fmtNum(s.weightKg)}x${reps.join('x')}${s.rpe == null ? '' : ` @${fmtNum(s.rpe)}`}`);
    i = j;
  }
  return parts.join(' ');
}

export function formatLog(sets: SetEntry[], note: string): string {
  const done = sets.filter((s) => s.done);
  return [done.length ? formatSets(done) : '', note.trim()].filter(Boolean).join(NOTE_SEPARATOR);
}

/** Etiqueta corta de la semana i del bloque (0 → "S1"). */
export const weekTag = (i: number) => `S${i + 1}`;

/**
 * Reparte el texto de la celda de registro por semanas. Acepta "S1:", "Sem 1:", "Semana 9:"
 * (número del entrenador). Un texto sin prefijos se asigna a la primera semana.
 */
export function splitWeeks(text: string, weekNumbers: number[]): string[] {
  const out = weekNumbers.map(() => '');
  const value = text.trim();
  if (!value) return out;
  const re = /^\s*(s|sem|semana)\.?\s*(\d+)\s*[:\-–]\s*(.*)$/i;
  const lines = value.split(/\r?\n/);
  if (!lines.some((l) => re.test(l))) {
    out[0] = lines.map((l) => l.trim()).filter(Boolean).join(' ');
    return out;
  }
  let current = 0;
  for (const line of lines) {
    const m = re.exec(line);
    if (m) {
      const n = Number(m[2]);
      let idx = m[1]!.toLowerCase() === 's' ? n - 1 : weekNumbers.indexOf(n);
      if (idx < 0 || idx >= out.length) idx = n >= 1 && n <= out.length ? n - 1 : 0;
      current = idx;
      out[idx] = [out[idx], m[3]!.trim()].filter(Boolean).join(' ');
    } else if (line.trim()) {
      out[current] = [out[current], line.trim()].filter(Boolean).join(' ');
    }
  }
  return out;
}

export function joinWeeks(parts: string[]): string {
  return parts
    .map((p, i) => (p.trim() ? `${weekTag(i)}: ${p.trim()}` : ''))
    .filter(Boolean)
    .join('\n');
}

/** Kilos totales movidos (peso x repeticiones, contando "10+3" como 13). */
export function volumeOf(sets: Pick<SetEntry, 'weightKg' | 'reps' | 'done'>[]): number {
  let total = 0;
  for (const s of sets) {
    if (!s.done || !s.weightKg) continue;
    const reps = s.reps.split('+').reduce((a, r) => a + (Number.parseInt(r, 10) || 0), 0);
    total += s.weightKg * reps;
  }
  return Math.round(total);
}

/** Clave para reconocer el mismo ejercicio entre bloques (sin tildes ni signos). */
export function exerciseKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
