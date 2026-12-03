# Sistema WebAR Basado en Image Tracking para Paseo Aranjuez (8th Wall)

Implementación funcional del Proyecto de Grado **"Sistema WebAR basado en Image Tracking para la promoción interactiva de los locales comerciales de Paseo Aranjuez"** (Nicolette Chalup, Carrera de Ingeniería de Sistemas, Universidad Católica Boliviana "San Pablo", Cochabamba – Bolivia).

Stack: **React + Vite** (frontend), **Express** (backend REST), **Prisma + SQLite con migraciones** (persistencia) y **8th Wall** (motor WebAR open-source de Image Tracking).

## Estructura

- `prisma/schema.prisma`: modelo de datos (7 entidades de la Tabla 2.5) con usuarios administrativos autenticados, locales, campañas versionadas, imágenes objetivo versionadas, contenidos, sesiones y eventos deduplicados.
- `prisma/migrations/`: migraciones SQL generadas por Prisma Migrate.
- `prisma/seed.js`: datos iniciales (usuarios con contraseña, locales, campañas versionadas, objetivos y contenidos).
- `src/server/auth.js`: autenticación con scrypt y tokens HMAC; autorización por rol.
- `src/server/validation.js`: reglas y mensajes de validación del servidor para login, locales, campañas, archivos y parámetros.
- `src/server/permissions.js`: matriz única de permisos por rol (RBAC).
- `src/server/core-service.js`: reglas de campañas, validación de archivos, image targets, telemetría y los 7 indicadores operativos (Tabla 2.7).
- `src/server/poster-qr.mjs`: genera localmente el QR de acceso AR y lo incrusta en un sello compacto en la esquina inferior derecha antes de regenerar el image target.
- `src/server/app.js`: API REST (pública, autenticación, administración y telemetría), QR público, rate limiting y cabeceras de seguridad.
- `client/src/validation.js`: validación de formularios en el cliente con avisos por campo.
- `client/src/permissions.js`: utilidades de interfaz que consumen los permisos devueltos por la API.
- `client/src/views/Assets.jsx`: carga de image targets y medios para Producción y Diseño.
- `client/src/views/Health.jsx`: diagnóstico operativo para Tecnología y Operaciones.
- `client/src/webar/capabilities.js`: detección de HTTPS, WebGL, WebAssembly SIMD, versión de iOS y navegador embebido.
- `client/src/webar/loadEngine.js`: carga reintentable del motor y del chunk de Image Tracking.
- `client/src/webar/WebARController.js`: ciclo de vida del motor, cámara trasera, contenido por target, video compatible con iOS y telemetría.
- `client/src/components/WebARModal.jsx`: experiencia AR, errores específicos y consulta alternativa sin cámara.
- `client/src/components/PublicExperience.jsx`: experiencia pública en `/ar/:campaignId` para enlaces y QR.
- `scripts/generate-image-targets.mjs`: genera afiches de alto contraste y los image targets (metadata JSON + luminancia 480×640 + miniatura 263×350).
- `tests/istqb-validation.test.js`: suite ISTQB (Sección 2.11) sobre una base de datos de prueba.

## Requisitos

- Node.js ≥ 18 (probado con Node 22).
- Para probar en un teléfono: **HTTPS** y un navegador compatible.
- **iOS:** Safari 16.4 o superior (WKWebView 14.3+). **Android:** Chrome/Firefox/Samsung Internet/Edge actualizados.
- La cámara no funciona por `http://` en red local. Usa un túnel HTTPS (ngrok, Cloudflare Tunnel) o un certificado válido.

## Puesta en marcha

```bash
npm install
npm run db:migrate
npm run db:seed
npm run prepare-targets
npm run dev
```

Abre http://localhost:5173. El frontend de desarrollo proxifica `/api`, `/image-targets` y `/media` al backend en `:3000`.

### Credenciales de demostración

| Usuario | Contraseña | Rol |
|---|---|---|
| `marketing` | `marketing123` | Dirección de Marketing |
| `gerencia` | `gerencia123` | Gerencia |
| `produccion` | `produccion123` | Producción y Diseño |
| `tecnologia` | `tecnologia123` | Tecnología y Operaciones |
| `community` | `community123` | Community Manager |

Cambia estas contraseñas y `AUTH_SECRET` antes de cualquier uso real. Para una demostración sin login, define `AUTH_DISABLED=true` en el servidor (usa el rol Dirección de Marketing).

### Funcionalidades por rol

| Rol | Funcionalidades principales |
|---|---|
| Dirección de Marketing | Crear y editar campañas y locales; editar contenido y textos de las campañas; ver campañas, reportes y afiches. |
| Gerencia | Aprobar/publicar y archivar campañas; ver campañas, versiones y reportes. |
| Producción y Diseño | Generar image targets y subir medios AR; ver campañas, afiches y reportes. |
| Community Manager | Solo lectura de campañas, locales y reportes; probar la experiencia AR. |
| Tecnología y Operaciones | Ver reportes, todas las versiones y el estado del sistema; probar la experiencia AR. |

Los botones y formularios se ocultan según el rol, pero la autoridad real se verifica en cada endpoint del servidor. Todas las campañas nuevas deben tener `fecha_inicio` igual o posterior a hoy; el servidor y el cliente muestran avisos explícitos para fechas pasadas, fin anterior al inicio, campos obligatorios, URLs CTA, WhatsApp y archivos inválidos.

### Probar desde el celular

La cámara exige un contexto seguro. Opciones recomendadas:

1. Túnel HTTPS: `ngrok http 5173` o `cloudflared tunnel --url http://localhost:5173`. Abre la URL HTTPS del túnel.
2. Producción local: `npm run build` y `npm start`, detrás de un proxy HTTPS.

No uses `http://<IP-LAN>:5173` para la experiencia AR: el navegador bloqueará la cámara.

## Experiencia pública y QR

- Cada campaña tiene una URL pública: `/ar/<campaignId>` (también se acepta `/?campaign=<campaignId>`).
- Al generar un afiche se integra un sello compacto con el QR en la **esquina inferior derecha**, con el ID de la campaña destino. El image target 8th Wall se regenera desde ese afiche final, de modo que el póster impreso y el objetivo de seguimiento son el mismo archivo.
- En el formulario de campaña el ID se asigna automáticamente. En la vista **Producción AR** debes escribir el mismo ID que tendrá la campaña antes de subir el afiche.
- El QR se genera localmente con `qrcode` (sin APIs externas) y usa corrección de errores M, zona tranquila y contraste suficiente. El sello ocupa alrededor del 17 % del ancho y se calcula para impresión: en un afiche de 30 cm el QR mide unos 4 cm y cada módulo más de 1 mm, sin banda blanca y sin tocar el área superior de tracking.
- El QR suelto sigue disponible en `GET /api/v1/public/campaigns/<campaignId>/qr?size=512` y se puede descargar desde el modal del afiche.
- Configura `PUBLIC_BASE_URL` con la URL HTTPS pública **antes de generar los afiches** para que los QR impresos apunten al dominio correcto. Si cambias esa URL, vuelve a generar el afiche y su image target.
- Sin `PUBLIC_BASE_URL`, los afiches demo se generan con `http://localhost:5173` y el servidor usa el host de la petición para el QR suelto.

## Producción

```bash
npm run build
NODE_ENV=production npm start
```

Define al menos:

```dotenv
DATABASE_URL="file:./dev.db"
PORT=3000
NODE_ENV=production
PUBLIC_BASE_URL="https://tu-dominio.example"
AUTH_SECRET="un-secreto-largo-y-aleatorio"
CORS_ORIGINS="https://tu-dominio.example"
```

Express sirve la API, los estáticos y la SPA. Para HTTPS se recomienda un proxy inverso (Caddy, Nginx o un túnel) delante del puerto 3000.

## 8th Wall

- Sin `VITE_8THWALL_APP_KEY`, se usa el motor open-source `@8thwall/engine@0.1.0` desde CDN o desde `VITE_XR_ENGINE_SRC`.
- La versión open-source es **pre-release**: fija la versión y repite las pruebas al actualizarla.
- Para mayor estabilidad en el mall, puedes self-hostear los artefactos del motor y apuntar `VITE_XR_ENGINE_SRC` a tu propia URL.
- La ruta antigua `apps.8thwall.com/xrweb?appKey=...` es legacy; verifica la licencia y disponibilidad antes de usarla.
- Image Targets no requiere SLAM. No se cargan modelos 3D ni reconocimiento facial.

## Pruebas

```bash
npm test
npm run build
```

La suite `tests/istqb-validation.test.js` usa una base SQLite de prueba con migraciones y sus 25 casos cubren reglas de publicación, RBAC, validación de formularios y fechas, validación de archivos, deduplicación, intervalos de seguimiento, versionado, campañas vencidas y el QR incrustado en el afiche.

## Limitaciones documentadas

- La compatibilidad se verifica en dispositivos concretos; no se garantiza un funcionamiento idéntico en todos los equipos.
- Los reportes describen actividad registrada; no miden atención, visitas al local ni ventas.
- Las pruebas de aceptación se realizan con campañas ficticias y un grupo reducido de usuarios.
- Si el afiche impreso cambia de diseño, se debe generar y probar un nuevo image target.
