/* Web Push para NySo's: se carga dentro del service worker de Workbox (workbox.importScripts en vite.config.ts).
 *
 * El servidor manda Declarative Web Push ({ web_push: 8030, notification: { title, body, navigate, … } }).
 * - Safari 18.4+ (iOS/iPadOS/macOS) lo muestra sin ejecutar este código y abre `navigate` al pulsarlo.
 * - Resto de navegadores (y iOS 16.4–18.3) entregan el JSON aquí y lo mostramos nosotros.
 * Los botones "Tomado/No" solo se ven donde el navegador admite actions (Chrome/Edge/Android); iOS no los admite.
 */
self.addEventListener('push', (event) => {
  let msg = {};
  try {
    msg = event.data ? event.data.json() : {};
  } catch {
    msg = { notification: { title: "NySo's", body: event.data ? event.data.text() : '' } };
  }
  const n = msg.notification || msg;
  if (!n || !n.title) return;
  const url = n.navigate || '/';
  const isReminder = url.includes('/entreno/recordatorio');
  event.waitUntil(
    self.registration.showNotification(n.title, {
      body: n.body,
      tag: n.tag,
      lang: n.lang || 'es-ES',
      dir: n.dir || 'auto',
      silent: Boolean(n.silent),
      icon: '/pwa-192x192.png',
      data: { url },
      actions: isReminder
        ? [
            { action: 'taken', title: 'Tomado' },
            { action: 'skip', title: 'No' },
          ]
        : [],
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin);
  if (event.action === 'taken' || event.action === 'skip') url.searchParams.set('accion', event.action);
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windows) {
        if (new URL(client.url).origin !== url.origin) continue;
        await client.focus();
        if ('navigate' in client) return client.navigate(url.href).catch(() => self.clients.openWindow(url.href));
        return undefined;
      }
      return self.clients.openWindow(url.href);
    })(),
  );
});
