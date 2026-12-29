# CLAUDE.md — Escritorio

Lanzador personal que une las apps del propietario. Proyecto **independiente**: no usa la Bitácora ni los tests de SHAAH. Historial en `CHANGELOG.md`.

## Estructura
- `index.html` (con CSP estricta: nada de scripts inline), `app.css`, `app.js`, `evento.js`, `sw.js` (service worker propio, red primero), `manifest.webmanifest`, iconos.
- `vendor/supabase-2.118.0.js`: login de Google (misma sesión que SHAAH y Cocina; mismo origen `trypartylol-max.github.io`).
- Documentos fijados: lista en `fijados.js` (`window.FIJADOS`), tarjeta debajo de «Próximos días». Un fijado con `live: 'proyectos'` abre el panel en vivo, que lee el proyecto Supabase propio «escritorio» (`lmqibcpbppaxbggpsdjh`): la función de borde `proyectos` valida la sesión de Google de SHAAH (solo el dueño) y devuelve la tabla `public.proyectos` (sin políticas RLS; se escribe por SQL con `public.set_proyecto(...)`). Los estados no van en este repo: es público.
- Lista de apps: `BUILTIN` en `app.js`. Las que llevan `f: 1` van dentro de la carpeta del dock (`FOLDER`, «Más»). Cada app vive en su propio repo; aquí solo va el enlace.

## Datos
- API de Apps Script (constantes `API` y `PRIV` en `app.js`), atada a la hoja Plata26 del propietario. El código de esa API no está en este repo.
- Credencial: clave del dispositivo en localStorage (`esc-key`) o JWT de la sesión de Supabase.

## Tests
- `npm install` y `CHROMIUM_PATH=/ruta/a/chrome npm test` (Playwright, ~30 s). Abren la página real con un servidor local y la API de Apps Script simulada (`tests/escritorio.test.cjs`): carga sin errores a 2560/1440/390 px, cifras del detalle en fila sin cortarse, Enter/Esc por ellas y sus detalles, futuros y ⌘K. Córrelos antes de publicar y añade un caso cuando cambies algo del resumen o los detalles.
- En este entorno: `CHROMIUM_PATH=$(ls -d /opt/pw-browsers/chromium-1243/chrome-linux*/chrome)`.

## Publicar
- GitHub Pages sirve `main`. El propietario revisa antes: no hagas merge de un cambio visible sin su "publica".
- Al cambiar archivos: actualiza `?v=` en `index.html` y sube `CACHE` en `sw.js`.
- El diseño se juzga a la resolución de su monitor (~2560 px).
