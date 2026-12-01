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

## Otro evento

Cambia los datos en `config.js` y el valor de `EVENTO_ID`, y actualiza ese mismo
valor en la política `registro publico` de `supabase/schema.sql` (ejecútalo otra vez).
