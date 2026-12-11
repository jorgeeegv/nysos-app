# Desplegar la PWA en AWS Amplify Hosting (prueba)

Solo el frontend va a Amplify. La API, Postgres y el worker siguen en el VPS
(`https://141-94-220-4.sslip.io`). Amplify sirve la PWA y **proxifica `/api/*` al VPS**, así que
para el navegador todo es el mismo origen: la cookie `nysos_rt` (`HttpOnly`, `SameSite=Strict`)
sigue funcionando sin tocar CORS ni la auth.

## Por qué Amplify Hosting y no el "nuevo Amplify" (Gen 3)

AWS relanzó Amplify en re:Invent 2026 (Gen 3, `amplify.jsonc`). Para este caso no sirve todavía:

- Sus `routes` no admiten proxy inverso a una URL externa; la guía de migración dice que una SPA que
  lo necesite "se queda en Amplify Hosting por ahora".
- Sin proxy, la API quedaría en otro sitio (`amplifyapp.com` frente a `sslip.io`). La cookie de
  refresh pasaría a ser de terceros y Safari/iOS las bloquea (ITP): la sesión no persistiría en el iPhone.

Amplify Hosting sigue operativo y sin fecha de retirada.

## Ficheros en el repo

| Fichero | Para qué |
|---|---|
| `amplify.yml` | Build: Node 26 (nvm), pnpm 10.28, `pnpm build`, artefactos en `dist`, caché del store de pnpm |
| `customHttp.yml` | Cabeceras: seguridad (igual que Caddy) y `no-cache` en `sw.js`, manifest e `index.html` |
| `amplify/custom-rules.json` | Reglas: proxy `/api/<*>` → VPS (200) y fallback SPA a `index.html` |
| `make amplify-rules APP_ID=…` | Aplica las reglas y la caché `AMPLIFY_MANAGED` con AWS CLI |

No hay secretos ni variables de entorno: la PWA no los necesita.

## Pasos en la consola de AWS (los haces tú)

1. **Consola de Amplify Hosting** (una región europea, p. ej. `eu-west-1`).
   Si la consola abre el nuevo Amplify, entra en la versión *Amplify Hosting*; no actives Gen 3 en la cuenta solo para esto.
2. **Create new app → GitHub** → autoriza la app de Amplify solo para `jorgeeegv/nysos-app`.
3. Rama: `master` (producción) o `main` para la prueba. Amplify detecta `amplify.yml`; no cambies la build.
4. **Save and deploy**. Cuando termine, copia el *App ID* (`d…`) y el dominio `https://<rama>.<id>.amplifyapp.com`.
5. **Reglas y caché** (desde tu equipo, con AWS CLI v2 y credenciales de un usuario IAM con `amplify:UpdateApp`):
   ```bash
   make amplify-rules APP_ID=d123abc456
   ```
   Equivale en la consola a *Hosting → Rewrites and redirects* (pegar `amplify/custom-rules.json` en
   *Manage redirects → Open text editor*) y *Hosting → Custom headers and cache → Cache key settings →
   Include cookies in cache key*. Esto último asegura que la cookie llega a la API a través del proxy.
6. Abre la URL de Amplify, inicia sesión y comprueba (abajo).

## Comprobación

- `curl -sI https://<rama>.<id>.amplifyapp.com/api/health` → `200` y `cache-control: no-store`.
- Login → recarga la página: sigue la sesión (la cookie viaja por el proxy).
- DevTools → Application → Service Workers: `sw.js` activo; en Network, `sw.js` con `cache-control: no-cache`.
- Una ruta profunda (`/finanzas`) recargada devuelve la app, no un 404.
- En el iPhone: Safari → Compartir → Añadir a pantalla de inicio.

## Notas

- **Coste**: capa gratuita de Amplify Hosting 12 meses (1.000 min de build, 15 GB servidos/mes);
  después ~0,01 $/min de build y 0,15 $/GB servido. Para un solo usuario es prácticamente 0.
- **Rate limit de la API**: la IP del cliente llega en `X-Forwarded-For` (CloudFront la conserva) y
  Fastify usa `trustProxy`, así que el límite sigue siendo por IP del cliente y no por IP de AWS.
- **Sesiones**: la cookie es por dominio. Iniciar sesión en Amplify no comparte sesión con
  `141-94-220-4.sslip.io`; son dos instalaciones de la PWA independientes.
- **Volver atrás**: borra la app en Amplify. El VPS no cambia en nada.
