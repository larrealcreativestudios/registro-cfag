// Datos del evento y conexión a Supabase.
// La clave "publishable" (o "anon") es pública por diseño: la seguridad la dan
// las reglas de la base de datos (supabase/schema.sql).
// NUNCA pongas aquí una clave "secret" o "service_role".
window.CONFIG = {
  SUPABASE_URL: "https://lfmqexmysxilxijunrmh.supabase.co",
  SUPABASE_KEY: "sb_publishable_SqVY_qijTf7M9OjN_gnUQQ_bQTgbTOi",
  EVENTO_ID: "christmas-party-2026",
  EVENTO_NOMBRE: "Christmas Party",
  EVENTO_FECHA: "2026-12-06", // AAAA-MM-DD
  EVENTO_LUGAR: "Aloft Lake Nona",
  LOGO: "" // ejemplo: "assets/logo.png"
};
