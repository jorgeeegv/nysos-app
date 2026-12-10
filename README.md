# nysos-app

PWA de NySo's para iPhone (instalable desde Safari → Compartir → Añadir a pantalla de inicio).
No caduca ni necesita Apple Developer Program: cada despliegue se actualiza solo vía service worker.

Stack: React 19 · Vite 8 · vite-plugin-pwa (Workbox) · TanStack Router y Query · openapi-fetch · Recharts.

## Desarrollo

```bash
make install
make dev            # http://localhost:5173, /api se proxifica a nysos-api en :3000
make check          # lint + tipos + tests
make api-types      # regenera src/api/schema.d.ts desde ../nysos-api/openapi.json
```

Entorno completo (Postgres + API + worker + PWA): `make dev` en `nysos-infra`.
Desde el iPhone en tu Wi-Fi puedes abrir `http://<ip-de-tu-mac>:5173` para probar la interfaz;
instalarla como PWA requiere HTTPS, así que eso se prueba ya en el VPS.

Este repo no necesita secretos: la PWA no guarda claves. La sesión usa un access token
en memoria y un refresh token en cookie `HttpOnly` emitida por la API (mismo dominio).

## Estructura

```
src/
  api/          cliente tipado (openapi-fetch) + schema generado
  features/     auth, finance, simulator, training
  lib/          formato y parseo de dinero (céntimos)
  index.css     tokens claro/oscuro, safe areas de iOS
```

## Notas iOS

- Inputs a 16 px para evitar el zoom de Safari al enfocar.
- `viewport-fit=cover` + `env(safe-area-inset-*)` para notch y home indicator.
- La API nunca se cachea en el service worker: los datos siempre vienen frescos.
- Safari puede borrar el almacenamiento local tras 7 días sin abrir la PWA; no afecta porque los datos viven en el servidor.
