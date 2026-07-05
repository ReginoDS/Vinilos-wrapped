# Log: botón editar escucha (lápiz) en el swipe

**Fecha:** 2026-07-05
**Ámbito:** `index.html` (CSS, HTML del log, JS), `sw.js` (bump `APP_VERSION` al final de la rama)
**Depende de:** swipe shrink ya implementado en esta rama (margin-right, zona de 64px)

## Objetivo

Añadir un botón de editar (icono lápiz, fondo azul) a la izquierda de la papelera
en la zona de acciones que revela el swipe del historial. Al tocarlo se abre un
modal para cambiar el álbum, la fecha y/o la hora de la escucha.

## Interacción del swipe

- Zona de acciones: pasa de 64px a **128px** (dos botones de 64px: lápiz | papelera;
  la papelera se queda en el borde derecho).
- `.log-item.swiped` → `margin-right:128px`.
- Umbrales del drag escalados: clamp a `[-144, 0]`, snap de apertura en `dx < -64`.
- Lápiz: fondo azul oscuro (paleta de la app, análogo al rojo `#3a0a0a`/`#5a1010`
  de la papelera: base `#0a1f3a`, hover `#10305a`, trazo del icono `#5292e0`).
- Tocar el lápiz cierra el swipe y abre el modal de edición.

## Modal de edición

Modal pequeño con el mismo patrón/estilos que los modales existentes:

- **Álbum**: `<select>` con toda la colección (`DB.vinyls`) ordenada
  alfabéticamente por artista + álbum, preseleccionado el vinilo actual.
- **Fecha**: `<input type="date">` precargado con la fecha de la escucha (local).
- **Hora**: `<input type="time">` precargada con la hora de la escucha (local).
- Botones **Guardar** / **Cancelar**.
- Validación: fecha/hora no vacías y parseables; si no, no se guarda.
  Fechas pasadas o futuras son válidas (no se restringe).

## Modelo de datos: editar = borrar + recrear

`mergePlays` (index.html:1654) dedupea por `id` sin resolución de conflictos por
contenido: una edición in place (mismo id) sería revertida por otro dispositivo
en el siguiente sync. Por tanto `DB.editPlay(oldId, {vinylId, ts})` hace:

1. `deletePlay(oldId)` → tombstone `{id: oldId, ts: now}` (gana sobre la play
   vieja porque `tombstone.ts > play.ts`).
2. Push de play nueva: `{id: <nuevo id, mismo formato que addPlay>, vinylId,
   ts: <fecha+hora editadas, ISO>, userId: <userId ORIGINAL de la play>}`.
3. Reordenar `DB.plays` por `ts` (localeCompare) antes de guardar, para que la
   entrada aparezca en su posición cronológica ya antes del siguiente sync
   (localmente `addPlay` solo hace push; el orden lo garantiza `mergePlays` en
   cada sync, así que sin este sort la fila editada saldría arriba del todo
   hasta sincronizar).

El `userId` original se conserva: editar una escucha no cambia de quién es.

## Tras guardar

Igual que el borrado (`confirmDeletePlay`, index.html:3603): `renderLog()`,
`updateCounters()`, `updateBadges()`, toast («Escucha actualizada»), y
`if(GH.ok) syncNow()`. Sin PAT no se sincroniza (modo local).

## Verificación (manual, localhost:8123)

1. Swipe revela lápiz (azul) + papelera (roja), fila encogida 128px, todo visible.
2. Umbrales: abre pasado ~64px de drag, cierra si menos.
3. Lápiz abre el modal con álbum/fecha/hora actuales precargados.
4. Cambiar solo la hora → la fila se actualiza, misma posición si no cambia el orden.
5. Poner una fecha antigua → la entrada se recoloca cronológicamente al momento.
6. Cambiar el álbum → carátula y textos nuevos en la fila.
7. Cancelar no toca nada. Borrado sigue funcionando igual.
8. Con PAT: tras guardar, `plays.json` remoto contiene tombstone del id viejo y
   la play nueva; el otro dispositivo converge al mismo estado.
9. Bump `APP_VERSION` (12.4 → 12.5) antes de mergear la rama (cubre swipe + edit).
