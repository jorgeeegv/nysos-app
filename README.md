# nysos-app

PWA de Cultus para iPhone y Android. Se instala con el botón del login: en Android abre el diálogo nativo; en iPhone muestra los pasos (Compartir → Añadir a pantalla de inicio), porque iOS no permite hacerlo desde una web.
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

Despliegue alternativo en AWS Amplify Hosting (solo frontend, `/api` proxificado al VPS): ver [docs/amplify.md](docs/amplify.md).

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

## Secciones y plantilla

Cada usuario elige qué secciones ve, en qué orden y con cuál abre la app (`src/lib/layout.ts`; el catálogo lo valida la API en `/account/layout`).
Un usuario nuevo pasa por el primer uso (`src/features/onboarding`), que parte de `TEMPLATE`. Desactivar una sección la oculta, no borra datos.

Lo que vive solo en el dispositivo (Entreno, suplementos, foto) se guarda por usuario: ver `claimKey` en `src/lib/localUser.ts`.

## Entreno (Excel)

Funciona sin API ni base de datos: el Excel es la fuente de verdad y se guarda en el dispositivo (IndexedDB, `src/features/training/store.ts`).

- **Crear**: sin Excel, `/entreno/crear` genera un .xlsx con la misma estructura (`excel/build.ts`) y sigue el mismo camino que uno importado.
- **Importar**: se guarda el .xlsx original y se detectan días, ejercicios, pauta y RPE por semana (`excel/plan.ts`).
- **Registrar**: al finalizar un día se escribe en la columna "Pesos - Repeticiones - @" con el formato del entrenador, una línea por semana: `S2: 60x6 @7 55x8x8 @6 · nota` (`excel/notation.ts`).
- **Ver/editar**: la hoja se pinta con sus estilos, combinadas y anchos; cualquier celda se puede editar o restaurar.
- **Exportar/compartir**: se genera el .xlsx original cambiando solo las celdas tocadas (`excel/xlsx.ts`) y se comparte con la hoja del sistema (WhatsApp) o se descarga.
- **Suplementos**: lista vacía al empezar, con los más habituales a un toque.
