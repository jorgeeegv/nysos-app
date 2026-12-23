import { useEffect } from 'react';
import { api } from '../../../api/client';
import { getTrainingState, subscribeTraining, update, type Supplement, type TrainingData } from '../store';
import { localIso } from '../dates';
import { resyncPush } from './push';

/**
 * Los suplementos viven en el dispositivo; la API solo guarda su hora de aviso para poder mandar el push.
 * Aquí se replica: lista de recordatorios (cuando cambian) y tomas de hoy (para no avisar de lo ya tomado).
 */

const withReminder = (d: TrainingData) => d.supplements.filter((s): s is Supplement & { reminder: string } => Boolean(s.reminder));
const signature = (d: TrainingData) => JSON.stringify(withReminder(d).map((s) => [s.id, s.name, s.emoji, s.dose, s.reminder]));

async function pushReminders(d: TrainingData) {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid';
  const items = withReminder(d).map((s) => ({ supplementId: s.id, name: s.name.trim() || 'Suplemento', emoji: s.emoji || '💊', dose: s.dose, time: s.reminder }));
  await api.PUT('/reminders/supplements', { body: { timeZone, items } });
}

async function pushIntake(supplementId: string, day: string, taken: boolean) {
  await api.PUT('/reminders/supplements/{supplementId}/intake', { params: { path: { supplementId } }, body: { day, taken } });
}

/** Marca una toma (sin alternar): la usan la pantalla del aviso y los botones de la notificación. */
export function setIntake(day: string, supplementId: string, taken: boolean) {
  update((d) => {
    const list = d.intakes[day] ?? [];
    const next = taken ? [...new Set([...list, supplementId])] : list.filter((x) => x !== supplementId);
    const intakes = { ...d.intakes };
    if (next.length) intakes[day] = next;
    else delete intakes[day];
    return { ...d, intakes };
  });
}

/** Arranca la réplica con la sesión iniciada. Con Suplementos oculto (`visible` false) vacía los avisos del servidor. Errores de red se ignoran: se reintenta en el próximo cambio o arranque. */
export function useReminderSync(enabled: boolean, visible: boolean) {
  useEffect(() => {
    if (!enabled) return;
    void resyncPush().catch(() => {});
    let lastSig: string | null = null;
    let lastTaken = new Set<string>();
    let lastDay = '';
    let timer: ReturnType<typeof setTimeout> | undefined;

    const check = () => {
      const st = getTrainingState();
      if (st.status !== 'ready') return;
      const d = visible ? st.data : { ...st.data, supplements: [] };
      const sig = signature(d);
      if (sig !== lastSig) {
        const first = lastSig === null;
        lastSig = sig;
        clearTimeout(timer);
        // Al arrancar se envía siempre (actualiza la zona horaria); al editar, con un pequeño retardo.
        timer = setTimeout(() => void pushReminders(d).catch(() => {}), first ? 0 : 1200);
      }
      const day = localIso();
      const reminderIds = new Set(withReminder(d).map((s) => s.id));
      const taken = new Set((d.intakes[day] ?? []).filter((id) => reminderIds.has(id)));
      if (day === lastDay) {
        for (const id of taken) if (!lastTaken.has(id)) void pushIntake(id, day, true).catch(() => {});
        for (const id of lastTaken) if (!taken.has(id)) void pushIntake(id, day, false).catch(() => {});
      } else {
        for (const id of taken) void pushIntake(id, day, true).catch(() => {});
      }
      lastDay = day;
      lastTaken = taken;
    };

    check();
    const off = subscribeTraining(check);
    return () => {
      off();
      clearTimeout(timer);
    };
  }, [enabled, visible]);
}
