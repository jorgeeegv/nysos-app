import { SkCard } from '../../ui/Skeleton';
import { toast } from '../training/ui';
import { GarminKey } from './GarminCard';
import { XiaomiSetup } from './XiaomiSetup';
import { WATCH_NAME, useSetWatchBrand, useWatch, type WatchBrand } from './watch';

const BRANDS: WatchBrand[] = ['garmin', 'xiaomi'];

/** Cuenta → Reloj: se elige la marca y debajo aparece cómo conectarla. */
export function WatchCard() {
  return (
    <>
      <h2>Reloj</h2>
      <WatchSetup />
    </>
  );
}

export function WatchSetup() {
  const watch = useWatch();
  const change = useSetWatchBrand();
  if (watch.isLoading) return <SkCard lines={2} button />;
  if (!watch.data) return <p className="card muted small">No disponible sin conexión.</p>;
  const { brand } = watch.data;

  return (
    <>
      <div className="card stack-sm">
        <div className="segmented-pill full" role="group" aria-label="Marca del reloj">
          {BRANDS.map((b) => (
            <button
              key={b}
              type="button"
              aria-pressed={brand === b}
              disabled={change.isPending}
              onClick={() => b !== brand && change.mutate(b, { onError: (e) => toast(e.message) })}
            >
              {WATCH_NAME[b]}
            </button>
          ))}
        </div>
        <p className="muted small">Los pasos y el sueño salen del reloj que elijas. Al cambiar no se borra nada de lo que ya tenías.</p>
      </div>
      {brand === 'garmin' ? <GarminKey /> : <XiaomiSetup />}
    </>
  );
}
