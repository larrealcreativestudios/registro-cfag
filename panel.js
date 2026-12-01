(() => {
  const C = window.CONFIG;
  const $ = (id) => document.getElementById(id);
  const CADA_MS = 10000;
  const clave = new URLSearchParams(location.hash.slice(1)).get("k") || "";

  let registros = [];
  let invitados = [];
  let vista = "registrados";
  let reloj;
  let pidiendo = false;

  const hora = new Intl.DateTimeFormat("es-US", { timeZone: "America/New_York", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const palabras = (texto) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const plural = (n, uno, varios) => n + " " + (n === 1 ? uno : varios);

  // Cada persona registrada (titular o acompañante) cubre como máximo a un invitado.
  function faltantes() {
    const personas = registros.flatMap((r) => [r.nombre, r.acompanante].filter(Boolean))
      .map((nombre) => ({ nombre, p: palabras(nombre), usada: false }));
    const lista = invitados.map((nombre) => ({ nombre, p: palabras(nombre), llego: false, parecido: "" }));
    const contiene = (a, b) => b.every((x) => a.includes(x));

    // 1) Mismo nombre, sin importar mayúsculas, tildes ni orden.
    for (const i of lista) {
      const igual = personas.find((x) => !x.usada && x.p.length === i.p.length && contiene(x.p, i.p));
      if (igual) { igual.usada = true; i.llego = true; }
    }
    // 2) Coincidencia parcial (p. ej. falta un segundo apellido): se marca para revisar.
    for (const i of lista.filter((x) => !x.llego)) {
      const cerca = personas.find((x) => !x.usada && Math.min(x.p.length, i.p.length) >= 2 && (contiene(x.p, i.p) || contiene(i.p, x.p)));
      if (cerca) { cerca.usada = true; i.parecido = cerca.nombre; }
    }
    return lista.filter((i) => !i.llego);
  }

  function filas() {
    const buscado = palabras($("buscar").value);
    const coincide = (texto) => {
      const p = palabras(texto);
      return buscado.every((b) => p.some((x) => x.startsWith(b)));
    };
    if (vista === "faltan") {
      return faltantes()
        .filter((i) => coincide(i.nombre))
        .map((i) => ({ principal: i.nombre, segundo: i.parecido ? "Revisar: se registró «" + i.parecido + "»" : "", fecha: "" }));
    }
    return registros
      .filter((r) => coincide(r.nombre + " " + (r.acompanante || "")))
      .map((r) => ({ principal: r.nombre, acompanante: r.acompanante || "", segundo: r.acompanante ? "Acompañante: " + r.acompanante : "Sin acompañante", fecha: hora.format(new Date(r.creado_en)) }));
  }

  function pintar() {
    const acompanantes = registros.filter((r) => r.acompanante).length;
    const pendientes = faltantes();
    $("total").textContent = registros.length + acompanantes;
    $("detalle").textContent = plural(registros.length, "registro", "registros") + " y " + plural(acompanantes, "acompañante", "acompañantes");
    document.querySelector('[data-vista="registrados"]').textContent = "Registrados (" + registros.length + ")";
    document.querySelector('[data-vista="faltan"]').textContent = invitados.length ? "Faltan (" + pendientes.length + ")" : "Faltan";

    const mostrar = filas();
    $("lista").replaceChildren(...mostrar.map((f) => {
      const li = document.createElement("li");
      const datos = document.createElement("div");
      const nombre = document.createElement("strong");
      nombre.textContent = f.principal;
      datos.append(nombre);
      if (f.segundo) {
        const segundo = document.createElement("span");
        segundo.textContent = f.segundo;
        datos.append(segundo);
      }
      li.append(datos);
      if (f.fecha) {
        const t = document.createElement("time");
        t.textContent = f.fecha;
        li.append(t);
      }
      return li;
    }));

    let aviso = "";
    if (vista === "faltan" && !invitados.length) aviso = "Todavía no se ha cargado la lista de invitados.";
    else if (!mostrar.length) {
      if ($("buscar").value.trim()) aviso = "Ningún nombre coincide con la búsqueda.";
      else aviso = vista === "faltan" ? "No falta nadie de la lista." : "Aún no hay registros.";
    }
    $("aviso").textContent = aviso;
    $("aviso").hidden = !aviso;
    $("descargar").disabled = !mostrar.length;
  }

  // Evita que un nombre se interprete como fórmula al abrir el archivo.
  const celda = (valor) => {
    const texto = /^[=+\-@\t\r]/.test(valor) ? "'" + valor : valor;
    return '"' + texto.replace(/"/g, '""') + '"';
  };

  $("descargar").addEventListener("click", () => {
    // Se descarga la vista elegida completa, aunque haya una búsqueda escrita.
    const busqueda = $("buscar").value;
    $("buscar").value = "";
    const datos = filas();
    $("buscar").value = busqueda;
    const tabla = vista === "faltan"
      ? [["Invitado que falta", "Nota"], ...datos.map((f) => [f.principal, f.segundo])]
      : [["Nombre", "Acompañante", "Fecha y hora (Florida)"], ...datos.map((f) => [f.principal, f.acompanante, f.fecha])];
    const csv = "﻿" + tabla.map((fila) => fila.map(celda).join(",")).join("\r\n");
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    enlace.download = (vista === "faltan" ? "faltan" : "registrados") + "-christmas-party.csv";
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 30000);
  });

  function sinAcceso() {
    clearTimeout(reloj);
    registros = [];
    invitados = [];
    $("lista").replaceChildren();
    $("panel").hidden = true;
    $("cargando").hidden = true;
    $("privado").hidden = false;
  }

  async function actualizar() {
    clearTimeout(reloj);
    if (pidiendo) return;
    pidiendo = true;
    const control = new AbortController();
    const limite = setTimeout(() => control.abort(), 15000);
    try {
      const headers = { apikey: C.SUPABASE_KEY, "Content-Type": "application/json" };
      if (C.SUPABASE_KEY.startsWith("eyJ")) headers.Authorization = "Bearer " + C.SUPABASE_KEY;
      const res = await fetch(C.SUPABASE_URL + "/rest/v1/rpc/ver_asistencia", {
        method: "POST", headers, signal: control.signal, cache: "no-store",
        body: JSON.stringify({ p_evento: C.EVENTO_ID, p_clave: clave }),
      });
      const cuerpo = await res.json();
      if (cuerpo?.message === "clave no valida") return sinAcceso();
      if (!res.ok) throw new Error("HTTP " + res.status);
      ({ registros, invitados } = cuerpo);
      $("cargando").hidden = true;
      $("panel").hidden = false;
      $("estado").className = "";
      $("estado").textContent = "Actualizado a las " + new Date().toLocaleTimeString("es-US", { timeZone: "America/New_York" }) + " (hora de Florida)";
      pintar();
    } catch {
      $("estado").className = "error";
      $("estado").textContent = "Sin conexión. La lista puede estar atrasada; se reintenta sola.";
      if ($("panel").hidden) $("cargando").textContent = "No se pudo cargar la lista. Reintentando…";
    } finally {
      clearTimeout(limite);
      pidiendo = false;
    }
    if (!document.hidden) reloj = setTimeout(actualizar, CADA_MS);
  }

  document.querySelectorAll("[data-vista]").forEach((b) => b.addEventListener("click", () => {
    vista = b.dataset.vista;
    document.querySelectorAll("[data-vista]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    pintar();
  }));
  $("buscar").addEventListener("input", pintar);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && $("privado").hidden && clave) actualizar(); });
  window.addEventListener("hashchange", () => location.reload());

  if (clave) actualizar();
  else sinAcceso();
})();
