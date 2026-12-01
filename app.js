(() => {
  const C = window.CONFIG;
  const $ = (id) => document.getElementById(id);
  const form = $("formulario");
  const nombre = $("nombre");
  const acompanante = $("acompanante");
  const boton = $("enviar");
  const error = $("error");

  const TEXTOS = {
    en: {
      anfitrion: "by Central Florida Advisor Group",
      titulo: "Register your attendance",
      nombre: "Your first and last name",
      acompanante: "Your guest's first and last name",
      ayuda: "Coming on your own? Leave this field blank.",
      enviar: "Confirm attendance",
      enviando: "Sending…",
      privacidad: "We will use these names to keep track of event attendance.",
      otro: "Register another person",
      faltaNombre: "Please enter your first and last name.",
      faltaAcompanante: "Enter your guest's full name or leave the field blank.",
      inactivo: "Registration is not active yet. Please tell the event team.",
      fallo: "We couldn't save your registration. Check your connection and try again.",
      ok: "You're registered!",
      duplicado: "That name is already registered",
      duplicadoTexto: "If you need to change your guest, please tell us at the check-in table.",
      invitado: "Guest",
    },
    es: {
      anfitrion: "de Central Florida Advisor Group",
      titulo: "Registra tu asistencia",
      nombre: "Tu nombre y apellido",
      acompanante: "Nombre y apellido de tu acompañante",
      ayuda: "Si vienes sin acompañante, deja este campo vacío.",
      enviar: "Confirmar asistencia",
      enviando: "Enviando…",
      privacidad: "Usaremos estos nombres para llevar la asistencia del evento.",
      otro: "Registrar a otra persona",
      faltaNombre: "Escribe tu nombre y apellido.",
      faltaAcompanante: "Escribe el nombre completo de tu acompañante o deja el campo vacío.",
      inactivo: "El registro todavía no está activo. Avisa al equipo del evento.",
      fallo: "No pudimos guardar tu registro. Revisa tu conexión e inténtalo otra vez.",
      ok: "¡Registro confirmado!",
      duplicado: "Ese nombre ya estaba registrado",
      duplicadoTexto: "Si necesitas cambiar tu acompañante, avisa en la mesa de entrada.",
      invitado: "Acompañante",
    },
  };

  let idioma = (navigator.language || "en").toLowerCase().startsWith("es") ? "es" : "en";
  try { idioma = TEXTOS[localStorage.getItem("idioma")] ? localStorage.getItem("idioma") : idioma; } catch {}

  let enviando = false;
  let claveError = null;
  let exito = null;
  const t = (clave) => TEXTOS[idioma][clave];

  function pintar() {
    document.documentElement.lang = idioma;
    document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = t(el.dataset.t); });
    document.querySelectorAll("[data-idioma]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.idioma === idioma)));
    boton.textContent = t(enviando ? "enviando" : "enviar");
    if (claveError) error.textContent = t(claveError);
    if (exito) {
      $("exito-titulo").textContent = t(exito.duplicado ? "duplicado" : "ok");
      const segunda = exito.duplicado ? t("duplicadoTexto") : exito.otro && t("invitado") + ": " + exito.otro;
      $("exito-nombres").textContent = [exito.yo, segunda].filter(Boolean).join("\n");
    }
    let fecha = "";
    if (C.EVENTO_FECHA) {
      fecha = new Date(C.EVENTO_FECHA + "T12:00:00").toLocaleDateString(idioma === "es" ? "es-US" : "en-US", { dateStyle: "long" });
    }
    const detalles = [fecha, C.EVENTO_LUGAR].filter(Boolean).join(" · ");
    $("detalles").textContent = detalles;
    $("detalles").hidden = !detalles;
  }

  document.querySelectorAll("[data-idioma]").forEach((b) => b.addEventListener("click", () => {
    idioma = b.dataset.idioma;
    try { localStorage.setItem("idioma", idioma); } catch {}
    pintar();
  }));

  $("evento").textContent = C.EVENTO_NOMBRE;
  if (C.LOGO) {
    $("logo").onload = () => { $("logo").hidden = false; $("marca").hidden = true; };
    $("logo").src = C.LOGO;
  }
  pintar();

  const limpiar = (texto) => texto.trim().replace(/\s+/g, " ");

  function mostrarError(clave, campo) {
    claveError = clave;
    error.textContent = t(clave);
    error.hidden = false;
    if (campo) {
      campo.setAttribute("aria-invalid", "true");
      campo.focus();
    }
  }

  function mostrarExito(datos) {
    exito = datos;
    pintar();
    form.hidden = true;
    $("exito").hidden = false;
    $("exito").focus();
  }

  async function guardar(registro) {
    const headers = {
      apikey: C.SUPABASE_KEY,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    };
    // Las claves antiguas (JWT) también van en Authorization.
    if (C.SUPABASE_KEY.startsWith("eyJ")) headers.Authorization = "Bearer " + C.SUPABASE_KEY;

    const control = new AbortController();
    const limite = setTimeout(() => control.abort(), 15000);
    try {
      const res = await fetch(C.SUPABASE_URL + "/rest/v1/registros_eventos", {
        method: "POST",
        headers,
        body: JSON.stringify(registro),
        signal: control.signal,
      });
      if (res.ok) return "ok";
      const cuerpo = await res.json().catch(() => ({}));
      if (cuerpo.code === "23505") return "duplicado";
      throw new Error("HTTP " + res.status);
    } finally {
      clearTimeout(limite);
    }
  }

  form.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (enviando) return;
    error.hidden = true;
    claveError = null;
    nombre.removeAttribute("aria-invalid");
    acompanante.removeAttribute("aria-invalid");

    const yo = limpiar(nombre.value);
    const otro = limpiar(acompanante.value);
    if (yo.length < 2) return mostrarError("faltaNombre", nombre);
    if (otro && otro.length < 2) return mostrarError("faltaAcompanante", acompanante);
    if (!C.SUPABASE_URL || !C.SUPABASE_KEY) return mostrarError("inactivo");

    enviando = true;
    boton.disabled = true;
    pintar();
    try {
      const resultado = await guardar({ evento: C.EVENTO_ID, nombre: yo, acompanante: otro || null });
      mostrarExito({ yo, otro, duplicado: resultado === "duplicado" });
    } catch {
      mostrarError("fallo");
    } finally {
      enviando = false;
      boton.disabled = false;
      pintar();
    }
  });

  $("otro").addEventListener("click", () => {
    form.reset();
    exito = null;
    $("exito").hidden = true;
    form.hidden = false;
    nombre.focus();
  });
})();
