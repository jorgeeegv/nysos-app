const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });

/** «ahora», «hace 5 minutos», «ayer»… a partir de una fecha ISO pasada. */
export function relative(iso: string) {
  const mins = Math.round((Date.parse(iso) - Date.now()) / 60_000);
  if (mins > -2) return 'ahora';
  if (mins > -60) return rtf.format(mins, 'minute');
  const hours = Math.round(mins / 60);
  if (hours > -24) return rtf.format(hours, 'hour');
  return rtf.format(Math.round(hours / 24), 'day');
}
