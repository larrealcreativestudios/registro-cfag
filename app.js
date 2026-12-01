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
      privadoTitulo: "Private registration",
      privadoTexto: "To register, scan the QR code for the event.",
    },
    es: {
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
      privadoTitulo: "Registro privado",
      privadoTexto: "Para registrarte, escanea el código QR del evento.",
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
  }

  document.querySelectorAll("[data-idioma]").forEach((b) => b.addEventListener("click", () => {
    idioma = b.dataset.idioma;
    try { localStorage.setItem("idioma", idioma); } catch {}
    pintar();
  }));

  $("lugar").textContent = C.EVENTO_LUGAR;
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

  // La clave del evento viaja en la parte "#k=..." del enlace del QR.
  const clave = new URLSearchParams(location.hash.slice(1)).get("k") || "";
  const configurado = Boolean(C.SUPABASE_URL && C.SUPABASE_KEY);

  async function llamar(funcion, datos) {
    const headers = { apikey: C.SUPABASE_KEY, "Content-Type": "application/json" };
    // Las claves antiguas (JWT) también van en Authorization.
    if (C.SUPABASE_KEY.startsWith("eyJ")) headers.Authorization = "Bearer " + C.SUPABASE_KEY;

    const control = new AbortController();
    const limite = setTimeout(() => control.abort(), 15000);
    try {
      const res = await fetch(C.SUPABASE_URL + "/rest/v1/rpc/" + funcion, {
        method: "POST",
        headers,
        body: JSON.stringify(datos),
        signal: control.signal,
      });
      const cuerpo = await res.json().catch(() => null);
      return { ok: res.ok, cuerpo };
    } finally {
      clearTimeout(limite);
    }
  }

  async function guardar(yo, otro) {
    const { ok, cuerpo } = await llamar("registrar_asistencia", {
      p_evento: C.EVENTO_ID, p_clave: clave, p_nombre: yo, p_acompanante: otro || null,
    });
    if (ok) return "ok";
    if (cuerpo?.code === "23505") return "duplicado";
    if (cuerpo?.message === "clave no valida") return "privado";
    throw new Error("registro rechazado");
  }

  function mostrarPrivado() {
    form.hidden = true;
    $("exito").hidden = true;
    $("privado").hidden = false;
  }

  async function abrir() {
    if (!clave) return mostrarPrivado();
    try {
      const { ok, cuerpo } = await llamar("clave_valida", { p_evento: C.EVENTO_ID, p_clave: clave });
      if (ok && cuerpo === false) return mostrarPrivado();
    } catch {
      // Sin conexión para comprobar: se muestra el formulario y la base de datos decide al enviar.
    }
    form.hidden = false;
  }

  window.addEventListener("hashchange", () => location.reload());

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
    if (!configurado) return mostrarError("inactivo");

    enviando = true;
    boton.disabled = true;
    pintar();
    try {
      const resultado = await guardar(yo, otro);
      if (resultado === "privado") return mostrarPrivado();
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

  if (configurado) abrir();
  else form.hidden = false;
})();
