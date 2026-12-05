(() => {
  const C = window.CONFIG;
  const $ = (id) => document.getElementById(id);
  const clave = new URLSearchParams(location.hash.slice(1)).get("k") || "";
  const GUARDA = "cfag-rifa-" + C.EVENTO_ID;
  const COLORES = ["#0b5fd9", "#0a3fb0", "#072a80"];
  const reducido = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let personas = [];   // { id, nombre, nota }
  let ganadores = [];  // { id, nombre, nota, hora, ausente }
  let girando = false;
  let giro = 0;        // ángulo actual de la rueda (radianes)
  let enRueda = [];    // lo que se dibuja ahora mismo
  let reloj;

  const canvas = $("rueda");
  const ctx = canvas.getContext("2d");
  const logo = new Image();
  logo.src = "assets/logo-cfag.png";
  logo.onload = () => dibujar();

  const normal = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).sort().join(" ");
  const horaFl = () => new Date().toLocaleTimeString("es-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });

  // Ganadores guardados en este navegador, para que recargar la página no permita repetirlos.
  try { ganadores = JSON.parse(localStorage.getItem(GUARDA) || "[]"); } catch { ganadores = []; }
  if (!Array.isArray(ganadores)) ganadores = [];
  const guardar = () => { try { localStorage.setItem(GUARDA, JSON.stringify(ganadores)); } catch {} };

  // Cada nombre cuenta una sola vez, aunque aparezca dos veces en el registro.
  function listaCompleta(datos, conAcomp) {
    const vistos = new Set();
    const salida = [];
    const sumar = (nombre, nota) => {
      const id = normal(nombre);
      if (!id || vistos.has(id)) return;
      vistos.add(id);
      salida.push({ id, nombre: nombre.replace(/\s+/g, " ").trim(), nota });
    };
    for (const r of [...datos].reverse()) {
      sumar(r.nombre, "");
      if (conAcomp && r.acompanante) sumar(r.acompanante, "Acompañante de " + r.nombre.replace(/\s+/g, " ").trim());
    }
    return salida;
  }

  let registros = [];
  const disponibles = () => {
    const fuera = new Set(ganadores.map((g) => g.id));
    return listaCompleta(registros, $("acomp").checked).filter((p) => !fuera.has(p.id));
  };

  function dibujar(angulo = giro, lista = enRueda) {
    const dpr = window.devicePixelRatio || 1;
    const lado = Math.round(canvas.clientWidth * dpr);
    if (!lado) return;
    if (canvas.width !== lado) { canvas.width = lado; canvas.height = lado; }
    const c = lado / 2;
    const anillo = lado * 0.014;
    const R = c - 2;
    const Ri = R - anillo;
    const hub = Ri * 0.13;
    ctx.clearRect(0, 0, lado, lado);

    ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2); ctx.fillStyle = "#c3cbe0"; ctx.fill();
    const n = lista.length;
    if (!n) {
      ctx.beginPath(); ctx.arc(c, c, Ri, 0, Math.PI * 2); ctx.fillStyle = "#0a1540"; ctx.fill();
    }
    const seg = (Math.PI * 2) / (n || 1);
    for (let i = 0; i < n; i++) {
      const ini = angulo + i * seg;
      let k = i % 3;
      if (i === n - 1 && k === 0 && n > 1) k = 1;
      ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, Ri, ini, ini + seg); ctx.closePath();
      ctx.fillStyle = COLORES[k]; ctx.fill();
      if (n > 1) { ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = Math.max(1, dpr * 0.8); ctx.stroke(); }

      const px = Math.max(6 * dpr, Math.min(Ri * 0.075, seg * Ri * 0.93 * 0.62));
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate(ini + seg / 2);
      ctx.font = "700 " + px + "px 'Red Hat Text', system-ui, sans-serif";
      ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fff";
      const ancho = Ri * 0.93 - hub * 1.35;
      let txt = lista[i].nombre;
      if (ctx.measureText(txt).width > ancho) {
        while (txt.length > 1 && ctx.measureText(txt + "…").width > ancho) txt = txt.slice(0, -1);
        txt = txt.trimEnd() + "…";
      }
      ctx.fillText(txt, Ri * 0.95, 0);
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(c, c, hub, 0, Math.PI * 2); ctx.fillStyle = "#00081f"; ctx.fill();
    ctx.lineWidth = anillo; ctx.strokeStyle = "#c3cbe0"; ctx.stroke();
    if (logo.complete && logo.naturalWidth) {
      const w = hub * 1.5;
      ctx.drawImage(logo, c - w / 2, c - (w * logo.naturalHeight / logo.naturalWidth) / 2, w, w * logo.naturalHeight / logo.naturalWidth);
    }
  }

  // redibujar = false: se queda el ganador a la vista en la rueda hasta cerrar el aviso.
  function pintarLista(redibujar = true) {
    const lista = disponibles();
    $("restan").textContent = lista.length;
    $("restan-texto").textContent = lista.length === 1 ? "nombre en la ruleta" : "nombres en la ruleta";
    $("girar").disabled = girando || !lista.length;
    $("vacio").hidden = lista.length > 0 || !redibujar;
    $("vacio").textContent = personas.length || registros.length ? "Ya salieron todos los nombres." : "Aún no hay nombres registrados.";
    $("sin-ganadores").hidden = ganadores.length > 0;
    $("bajar").disabled = !ganadores.length;
    $("ganadores").replaceChildren(...ganadores.map((g) => {
      const li = document.createElement("li");
      if (g.ausente) li.className = "ausente";
      const d = document.createElement("div");
      const b = document.createElement("b");
      b.textContent = g.nombre;
      d.append(b);
      const pie = [g.nota, g.ausente ? "No estaba presente" : "", g.hora].filter(Boolean).join(" · ");
      if (pie) { const s = document.createElement("small"); s.textContent = pie; d.append(s); }
      li.append(d);
      return li;
    }));
    if (redibujar) { enRueda = lista; dibujar(); }
  }

  // Número al azar uniforme y no sesgado.
  function azar(n) {
    const tope = Math.floor(2 ** 32 / n) * n;
    const u = new Uint32Array(1);
    do { crypto.getRandomValues(u); } while (u[0] >= tope);
    return u[0] % n;
  }

  function sinAcceso() {
    clearTimeout(reloj);
    $("app").hidden = true;
    $("cargando").hidden = true;
    $("privado").hidden = false;
  }

  async function traer() {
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
      if (cuerpo?.message === "clave no valida") { sinAcceso(); return false; }
      if (!res.ok) throw new Error("HTTP " + res.status);
      registros = cuerpo.registros;
      personas = listaCompleta(registros, true);
      $("cargando").hidden = true;
      $("app").hidden = false;
      $("estado").className = "";
      $("estado").textContent = "Lista actualizada a las " + horaFl() + " (hora de Florida).";
      return true;
    } catch {
      $("estado").className = "error";
      $("estado").textContent = "Sin conexión: se usa la última lista cargada.";
      if ($("app").hidden) $("cargando").textContent = "No se pudo cargar la lista. Reintentando…";
      return false;
    } finally { clearTimeout(limite); }
  }

  async function refrescar() {
    clearTimeout(reloj);
    if (!girando) { await traer(); if (!girando) pintarLista(!$("ganador").open); }
    if (!document.hidden) reloj = setTimeout(refrescar, 15000);
  }

  function mostrarGanador(g) {
    $("g-nombre").textContent = g.nombre;
    $("g-nota").textContent = g.nota;
    $("g-ausente").hidden = false;
    $("ganador").showModal();
    $("g-listo").focus();
  }

  async function sortear() {
    if (girando) return;
    girando = true;
    $("girar").disabled = true;
    $("acomp").disabled = true;
    clearTimeout(reloj);
    await traer();                 // toma también a quien se registró hace un momento
    const lista = disponibles();
    if (!lista.length) { girando = false; $("acomp").disabled = false; pintarLista(); refrescar(); return; }
    enRueda = lista;
    const idx = azar(lista.length);
    const seg = (Math.PI * 2) / lista.length;
    const destino = (idx + 0.5 + (Math.random() - 0.5) * 0.7) * seg;      // dónde cae dentro del segmento
    const falta = ((-Math.PI / 2 - destino - giro) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const total = falta + Math.PI * 2 * (reducido ? 1 : 7);
    const inicio = giro, dur = reducido ? 1200 : 7500, t0 = performance.now();
    await new Promise((fin) => {
      const paso = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        giro = inicio + total * (1 - Math.pow(1 - p, 4));
        dibujar(giro, lista);
        p < 1 ? requestAnimationFrame(paso) : fin();
      };
      requestAnimationFrame(paso);
    });
    giro = giro % (Math.PI * 2);
    const g = { id: lista[idx].id, nombre: lista[idx].nombre, nota: lista[idx].nota, hora: horaFl(), ausente: false };
    ganadores.push(g);
    guardar();
    girando = false;
    $("acomp").disabled = false;
    pintarLista(false);
    mostrarGanador(g);
    refrescar();
  }

  $("girar").addEventListener("click", sortear);
  $("g-listo").addEventListener("click", () => $("ganador").close());
  $("ganador").addEventListener("close", () => { if (!girando) pintarLista(); });
  $("g-ausente").addEventListener("click", () => {
    const g = ganadores[ganadores.length - 1];
    if (g) { g.ausente = true; guardar(); }
    $("ganador").close();
    sortear();
  });
  $("acomp").addEventListener("change", pintarLista);

  let sospecha;
  $("reiniciar").addEventListener("click", (e) => {
    if (girando) return;
    if (!sospecha) {
      e.target.textContent = "¿Seguro? Toca otra vez";
      sospecha = setTimeout(() => { sospecha = null; e.target.textContent = "Reiniciar sorteos"; }, 4000);
      return;
    }
    clearTimeout(sospecha); sospecha = null;
    e.target.textContent = "Reiniciar sorteos";
    ganadores = [];
    guardar();
    pintarLista();
  });

  const celda = (v) => '"' + (/^[=+\-@\t\r]/.test(v) ? "'" + v : v).replace(/"/g, '""') + '"';
  $("bajar").addEventListener("click", () => {
    const filas = [["Orden", "Ganador", "Nota", "Hora (Florida)", "Estado"],
      ...ganadores.map((g, i) => [String(i + 1), g.nombre, g.nota, g.hora, g.ausente ? "No estaba presente" : "Ganador"])];
    const csv = "﻿" + filas.map((f) => f.map(celda).join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "ganadores-rifa-christmas-party.csv";
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  });

  window.addEventListener("resize", () => dibujar());
  document.addEventListener("visibilitychange", () => { if (!document.hidden && clave && !girando) refrescar(); });
  window.addEventListener("hashchange", () => location.reload());
  if (document.fonts?.ready) document.fonts.ready.then(() => dibujar());

  if (clave) refrescar(); else sinAcceso();
})();
