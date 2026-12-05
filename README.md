# registro-cfag

Registro de asistencia para eventos de Central Florida Advisor Group.
Los invitados escanean un QR y escriben su nombre y el de su acompañante.

- `index.html`, `styles.css`, `app.js`: página en inglés y español (GitHub Pages).
- `assets/`: portada (arte de la invitación) y logo de CFAG.
- `config.js`: nombre, fecha y lugar del evento, y conexión a Supabase.
- `supabase/schema.sql`: tabla y reglas de seguridad.

## Ver la asistencia

En Supabase: **Table Editor → registros_eventos** (lista, exportable a CSV)
y **resumen_asistencia** (total de personas).

## Registro privado

Solo se puede registrar quien abre el enlace con la clave (`.../#k=...`), el del QR.
La clave está en Supabase (`privado.claves_evento`), nunca en este repositorio.
Para ver el enlace, ejecuta en el editor SQL el último `select` de `supabase/schema.sql`.

## Panel en vivo

`panel.html` muestra total, nombres, faltantes y permite descargar la lista (solo lectura).
Requiere su propia clave, creada con `supabase/panel.sql`.
Para ver quién falta, carga los invitados en `privado.invitados` (`evento`, `nombre`).

## Rifa

`rifa.html` es una ruleta con los nombres de los invitados registrados (los acompañantes no participan).
Usa la misma clave del panel en el enlace (`rifa.html#k=...`) y no necesita cambios en Supabase.
Cada sorteo toma la lista actual, elige con un número aleatorio seguro y no repite ganadores
(se guardan en el navegador donde se hace el sorteo).

## Otro evento

Cambia los datos y `EVENTO_ID` en `config.js`, sustituye ese mismo identificador
en las últimas líneas de `supabase/schema.sql` y ejecútalas para crear su clave.
