# Historial de cambios

## 2027-01-02 — Ganado sin la línea pequeña
- El resumen vuelve a mostrar solo «Ganado» y «Gastado». Cobrado y estimado se ven al tocar «Ganado».

## 2027-01-02 — Ganado = cobrado + estimado
- «Ganado» suma lo cobrado (recibos de Wolt, neto) y lo estimado (lo apuntado en SHAAH de los días que aún no tienen recibo). Debajo se ven las dos partes, y el detalle las explica. Antes salía solo lo de los recibos: 0 a principio de mes.
- Lee `cobrado` y `estimado` de la API nueva. Con la API anterior los calcula de `earned` (bruto, menos 5% de retención) y `week`, desde la hoja Jan27.

## 2026-12-30 — Más formas de ordenar «Tus proyectos»
- El botón de orden es ahora un menú: Por estado (los grupos En uso, En construcción, En pausa), Más reciente primero, Más viejo primero, Alfabético y Abandonados (sin tocar hace más de 2 semanas). Los cuatro últimos van en una sola lista. Se recuerda la elección (`esc-pj-sort`; los valores viejos new/old siguen valiendo).

## 2026-12-29 — Ordenar «Tus proyectos» y Fijados arriba
- Botón en el panel para ordenar por la última vez que se trabajó: más reciente primero o más viejo primero, dentro de cada grupo. Recuerda la elección en este navegador (`esc-pj-sort`).
- «Fijados» sube: debajo de los anillos de SHAAH y arriba de «Vouchers».

## 2026-12-29 — Última vez que se trabajó en cada proyecto
- Debajo del nombre de cada proyecto en «Tus proyectos» se ve cuándo se actualizó su fila por última vez (`updated_at`), en días de Israel: «hoy», «ayer», «hace N días» o la fecha.

## 2026-12-29 — Panel «Tus proyectos» más grande
- La ventana flotante del panel es más ancha y más alta, y su letra e íconos son más grandes, en la compu y en el celular.

## 2026-12-29 — Agencia de viajes
- Nueva app en el dock (sección Otros) con su ícono «KV» (`icons/kosher.png`, copiado de su repo). En «Tus proyectos» va en En construcción (id `kosher`).

## 2026-12-29 — Sin apps repetidas en el dock
- Una app propia (botón +) que repite una incluida, por nombre o por enlace, ya no se muestra (`isDup` en `app.js`). No se borra: sigue guardada en el navegador.

## 2026-12-29 — «Tus proyectos» por estado, Radar en el dock
- El panel en vivo se agrupa por estado como en Homecloud: En uso, En construcción y En pausa (`PJ_GROUPS` en `app.js`; un id nuevo cae en «Otros»).
- Íconos nuevos en el panel para MotoNoise y Radar. Radar entra al dock en Dinero con su ícono (`icons/radar.svg`, hecho con el logo de la página de Radar).

## 2026-12-29 — Event Scorecard vuelve al dock
- Event Scorecard sale de la carpeta «Más» y vuelve a su sección Forms. En la carpeta quedan netaudit, Torre de Control y Libro Mayor.

## 2026-12-29 — Carpeta «Más» en el dock
- Como en el celular: netaudit, Event Scorecard, Torre de Control y Libro Mayor van dentro de una carpeta «Más» al final del dock. Al tocarla se abre una ventana chica con sus íconos; se cierra con Esc, tocando afuera o al abrir una app. Las apps de la carpeta llevan `f: 1` en `BUILTIN`. Los atajos 1-9 solo cuentan las apps sueltas; ⌘K sigue encontrando todas.

## 2026-12-29 — Fijados debajo de Vouchers
- La tarjeta «Fijados» pasa a la columna derecha, justo debajo de «Vouchers» (antes iba debajo de «Próximos días»).

## 2026-12-29 — Iconos en «Tus proyectos»
- Cada fila del panel en vivo muestra el icono de su app (`PJ_ICON` en `app.js`, por el id de la tabla). Un proyecto sin icono muestra su inicial.

## 2026-12-25 — Detalle sin barra
- El detalle del budget ya no tiene barra: son las mismas cifras en una fila (Budget, Usado, Ritmo hoy, Futuros, Libre o «Te faltan»). Tocar cada una abre su detalle.

## 2026-12-25 — SHAAH en dos anillos
- La tarjeta de SHAAH muestra solo dos anillos, iguales a los de SHAAH (misma letra, colores, brillo y escala de notas): «Diario» (porcentaje de hoy) y «Semanal» (promedio de los últimos 7 días con registro, como en SHAAH). Salen los puntos, la racha y las barras de 14 días.

## 2026-12-25 — El detalle va aparte
- El detalle se abre y se cierra tocando «Te quedan» (flechita al lado); ya no hay botón «Ver detalle / Ver menos».
- Lo de arriba (Te quedan, por día, Ganado, Gastado y su barra) queda igual al abrirlo. Debajo aparece otra barra, la del budget, que no repite esos valores: % usado, ritmo, futuros, libre y budget. El balance del mes está al tocar «Ganado».

## 2026-12-25 — Ganado y Gastado en el resumen
- El budget resumido muestra también «Ganado» encima de «Gastado», con una sola barra entre los dos (rojo = gastado, verde = lo que queda de lo ganado, rayado = gastado de más), a la derecha de «Te quedan». Tocar cada uno abre su detalle.
- «por día» pasa debajo de «Te quedan».

## 2026-12-25 — Iconos nuevos
- Cada app tiene un color de fondo y un dibujo propio, fáciles de distinguir entre sí. Escritorio: azul con cuadrícula. Caja, Event Scorecard y Libro Mayor dejan el emoji. SHAAH no cambia.

## 2026-12-25 — Budget resumido y gasto a mano
- El budget muestra «Te quedan» y «por día»; lo demás (barra, futuros, balance) se abre con «Ver detalle», que se recuerda en cada dispositivo.
- El formulario de gasto va justo debajo del budget, también en el celular; en la compu eso llena el hueco que quedaba.
- Celular: el ojo de ocultar metas ya no tapa el porcentaje.

## 2026-12-18 — Documentos fijados
- Nueva tarjeta «Fijados» debajo de «Próximos días»: enlaces a documentos que el propietario fija. La lista vive en `fijados.js` (título, enlace, ícono, nota). Primer documento: «Tus proyectos en Claude Duet».
- ⌘K también abre los documentos fijados («Abrir …»).
- «Tus proyectos en Claude Duet» es un panel en vivo: el fijado muestra cuántas cosas te tocan y, al tocarlo, se abre el panel con cada proyecto (te toca / hago yo; tocar uno muestra su estado). Lee un proyecto Supabase propio («escritorio») con tu sesión de Google de SHAAH (solo el dueño) y se refresca al abrirlo, al volver a la pestaña y cada 2 min. El documento sigue en «Documento ↗».

## 2026-12-16 — Caja desde el Escritorio
- Los cajones Gastado, Futuros, Libre, Exceso y Balance terminan con «Ver en Caja ↗», que abre Caja en el mes actual con el filtro que corresponde.
- Tocar una categoría (en «Gastado» o en «Este mes vs …») abre Caja filtrada en esa categoría.

## 2026-12-16 — Ajustes de vista
- Compu con pantalla baja (≤1150 px de alto): íconos del dock más compactos para que entren todas las apps.
- Celular: el campo «Dónde / qué» ya no muestra el atajo de teclado G.

## 2026-12-16 — Links de apps vuelven a funcionar en el móvil
- En el iPhone tocar una app no hacía nada: la app se abría al terminar la animación, y Safari bloquea abrir pestañas fuera del toque (desde el arreglo anterior ya no había plan B que cambiara la pestaña). En pantallas táctiles el enlace ahora se abre al instante, en el mismo toque; el ícono solo hace el gesto de pulsar. En el computador no cambia nada.

## 2026-12-16 — Íconos como en el iPhone
- Cocina, Coach, netaudit, SHAAH y Torre de Control usan su mismo ícono de pantalla de inicio (copiados a `icons/`). Si una imagen no carga, vuelve el emoji. Caja, Libro Mayor y Event Scorecard no tienen ícono propio y siguen con emoji.
- Arreglo: al abrir una app, la pestaña del Escritorio ya no navega también a la app.

## 2026-12-15 — Coach y apps ordenadas por uso
- Nueva app Coach (`/coach/`).
- Secciones por uso: Diario (Cocina, Coach), Dinero (Caja), Sistema (netaudit, SHAAH local), Forms (Event Scorecard), Otros (Torre de Control, Libro Mayor, casi sin uso). Atajos 1–8 siguen ese orden.
- Apps propias guardadas en la sección vieja «Apps» pasan a «Diario».
- Animación al abrir una app (el ícono crece hasta llenar la pantalla); respeta «reducir movimiento». Los atajos 1–9 abren en el mismo orden que se ve en el panel.

## 2026-12-15 — netaudit reemplaza a WiFi Doctor
- El enlace «WiFi Doctor» pasa a «netaudit» (dashboard de red en homecloud, por Tailscale). WiFi Doctor quedó fusionado en netaudit.

## 2026-11-25 — Repo propio
- Escritorio sale del repo de SHAAH a `trypartylol-max/escritorio` (URL nueva: `/escritorio/`). La ruta vieja `/shaah/escritorio/` redirige aquí.
- Enlace de Cocina apunta a su repo propio (`/cocina/`).

## 2026-11-25 — Event Scorecard
- Enlace a Event Scorecard en su repo propio (`/scorecard/`).
