const CONFIG = {
  MEDIDOR_ID: "USR-0002-861",
  MEDIDOR_PIN: "1234",
  API_URL: "https://script.google.com/macros/s/AKfycbxjVyma7PX1WTBxufZ2b1k4Lia2bKkOQpR4z2tkpESXSWp9AbL-_qBg689uJLSdZ0Oz/exec", // Opcional: URL de Web App de Google Apps Script o Worker CORS
  STORAGE_KEY: "MEDIADOR_QUESO_STATE_V1",
  DEFAULT_COORDS: { lat: 8.9145, lng: -67.3585 }
};

const RUBROS_INICIALES = [
  { nombre: "Queso Duro Llanero", unidadesCompra: ["Paño", "Piezas"], unidadesVenta: ["Paño", "Piezas", "kg detallados"], permiteDetallado: true },
  { nombre: "Queso Arepero", unidadesCompra: ["Paño", "Piezas"], unidadesVenta: ["Paño", "Piezas", "kg detallados"], permiteDetallado: true },
  { nombre: "Queso Mozarela", unidadesCompra: ["Paño", "Piezas"], unidadesVenta: ["Paño", "Piezas", "kg detallados"], permiteDetallado: true },
  { nombre: "Queso Blanco Semiduro", unidadesCompra: ["Paño", "Piezas"], unidadesVenta: ["Paño", "Piezas", "kg detallados"], permiteDetallado: true },
  { nombre: "Queso de Mano", unidadesCompra: ["Paño", "Piezas"], unidadesVenta: ["Paño", "Piezas", "kg detallados"], permiteDetallado: true },
  { nombre: "Queso Guayanés", unidadesCompra: ["Paño", "Piezas"], unidadesVenta: ["Paño", "Piezas", "kg detallados"], permiteDetallado: true },
  { nombre: "Queso Telita", unidadesCompra: ["Paño", "Piezas"], unidadesVenta: ["Paño", "Piezas", "kg detallados"], permiteDetallado: true },
  { nombre: "Cuajada Fresca", unidadesCompra: ["Paño", "Piezas"], unidadesVenta: ["Paño", "Piezas", "kg detallados"], permiteDetallado: true },
  { nombre: "Nata Artesanal", unidadesCompra: ["Caja", "Piezas"], unidadesVenta: ["kg detallados", "Piezas"], permiteDetallado: true },
  { nombre: "Huevos Criollos", unidadesCompra: ["Caja"], unidadesVenta: ["Cartón", "Unidades"], permiteDetallado: false }
];

function crearEstadoInicial() {
  const ahora = new Date().toISOString();
  return {
    bloqueado: false,
    seccionActiva: "mercancia",
    coords: { ...CONFIG.DEFAULT_COORDS },
    unidadesCompraCatalogo: ["Paño", "Piezas", "Caja", "Saco"],
    unidadesVentaCatalogo: ["Paño", "Piezas", "kg detallados", "Cartón", "Unidades"],
    catalogoMercancia: RUBROS_INICIALES.map((r, idx) => ({
      id: `rub-init-${idx + 1}`,
      nombre: r.nombre,
      unidadesCompra: [...r.unidadesCompra],
      unidadesVenta: [...r.unidadesVenta],
      permiteDetallado: Boolean(r.permiteDetallado),
      actualizado_en: ahora
    })),
    proveedores: [],
    clientes: [],
    compras: [],
    ventas: [],
    gastos: [],
    reclamos: [],
    vehiculos: [],
    mensajes: []
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
    if (!raw) return crearEstadoInicial();
    const parsed = JSON.parse(raw);
    const base = crearEstadoInicial();
    return {
      ...base,
      ...parsed,
      coords: parsed.coords && typeof parsed.coords.lat === "number" ? parsed.coords : base.coords,
      unidadesCompraCatalogo:
        Array.isArray(parsed.unidadesCompraCatalogo) && parsed.unidadesCompraCatalogo.length > 0
          ? parsed.unidadesCompraCatalogo
          : base.unidadesCompraCatalogo,
      unidadesVentaCatalogo:
        Array.isArray(parsed.unidadesVentaCatalogo) && parsed.unidadesVentaCatalogo.length > 0
          ? parsed.unidadesVentaCatalogo
          : base.unidadesVentaCatalogo,
      catalogoMercancia:
        Array.isArray(parsed.catalogoMercancia) && parsed.catalogoMercancia.length > 0
          ? parsed.catalogoMercancia
          : base.catalogoMercancia,
      proveedores: Array.isArray(parsed.proveedores) ? parsed.proveedores : [],
      clientes: Array.isArray(parsed.clientes) ? parsed.clientes : [],
      compras: Array.isArray(parsed.compras) ? parsed.compras : [],
      ventas: Array.isArray(parsed.ventas) ? parsed.ventas : [],
      gastos: Array.isArray(parsed.gastos) ? parsed.gastos : [],
      reclamos: Array.isArray(parsed.reclamos) ? parsed.reclamos : [],
      vehiculos: Array.isArray(parsed.vehiculos) ? parsed.vehiculos : [],
      mensajes: Array.isArray(parsed.mensajes) ? parsed.mensajes : []
    };
  } catch (_) {
    return crearEstadoInicial();
  }
}

let AppState = loadState();

function saveState() {
  try {
    localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(AppState));
  } catch (err) {
    console.warn("No se pudo guardar en localStorage:", err);
  }
}

function uid(prefijo = "id") {
  return `${prefijo}-${Math.random().toString(36).slice(2, 8)}`;
}

function hoyISO() {
  return new Date().toISOString().slice(0, 10);
}

function ahoraISO() {
  return new Date().toISOString();
}

function ahoraTimeStr() {
  return new Date().toLocaleString("es-VE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function fmtMoney(num) {
  return Number(num || 0).toLocaleString("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function fmtUSD(num) {
  return `$${fmtMoney(num)}`;
}

function getNombresRubrosMercancia() {
  return (AppState.catalogoMercancia || []).map((r) => r.nombre);
}

function getConfigRubro(nombreProducto) {
  const encontrado = (AppState.catalogoMercancia || []).find(
    (r) => r.nombre.toLowerCase() === String(nombreProducto || "").trim().toLowerCase()
  );
  if (encontrado) return encontrado;
  return {
    nombre: nombreProducto || "Producto",
    unidadesCompra: [...AppState.unidadesCompraCatalogo],
    unidadesVenta: [...AppState.unidadesVentaCatalogo],
    permiteDetallado: true
  };
}

async function apiCall(payload) {
  if (!CONFIG.API_URL) return { ok: true, localOnly: true };
  try {
    const resp = await fetch(CONFIG.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.json();
  } catch (err) {
    console.warn("apiCall sin conexión o error remoto (se mantiene estado local):", err);
    return { ok: false, error: err.message };
  }
}

function refrescarTimeEstatico() {
  const t = ahoraTimeStr();
  const cmpTime = document.getElementById("cmp-time");
  const vtaTime = document.getElementById("vta-time");
  const cmpBadge = document.getElementById("cmp-time-badge");
  const vtaBadge = document.getElementById("vta-time-badge");

  if (cmpTime) cmpTime.value = t;
  if (vtaTime) vtaTime.value = t;
  if (cmpBadge) cmpBadge.textContent = `Time: ${t}`;
  if (vtaBadge) vtaBadge.textContent = `Time: ${t}`;
}

function setSeccionActiva(seccion) {
  const validas = [
    "mercancia", "proveedores", "compra", "deposito",
    "clientes", "venta", "balance", "mapa",
    "chat", "reclamos", "vehiculos"
  ];
  const target = validas.includes(seccion) ? seccion : "mercancia";
  AppState.seccionActiva = target;
  saveState();

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.section === target);
  });

  document.querySelectorAll(".section-panel").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `sec-${target}`);
  });

  const navBtn = document.querySelector(`.nav-item[data-section="${target}"]`);
  const tituloEl = document.getElementById("titulo-seccion-actual");
  if (tituloEl && navBtn) {
    tituloEl.textContent = navBtn.textContent.trim();
  }

  document.getElementById("sidebar")?.classList.remove("open");

  if (target === "mapa" && typeof refrescarMapa === "function") {
    setTimeout(() => refrescarMapa(), 80);
  }
}

function initBloqueoApp() {
  const lockScreen = document.getElementById("lock-screen");
  const formUnlock = document.getElementById("form-unlock");
  const pinInput = document.getElementById("unlock-pin");
  const errorEl = document.getElementById("unlock-error");

  const actualizarVistaBloqueo = () => {
    if (AppState.bloqueado) {
      lockScreen?.classList.remove("hidden");
      setTimeout(() => pinInput?.focus(), 50);
    } else {
      lockScreen?.classList.add("hidden");
      if (errorEl) errorEl.textContent = "";
    }
  };

  document.getElementById("btn-bloquear-app")?.addEventListener("click", () => {
    AppState.bloqueado = true;
    saveState();
    actualizarVistaBloqueo();
  });

  formUnlock?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (String(pinInput?.value || "").trim() === CONFIG.MEDIDOR_PIN) {
      AppState.bloqueado = false;
      if (pinInput) pinInput.value = "";
      saveState();
      actualizarVistaBloqueo();
    } else if (errorEl) {
      errorEl.textContent = "PIN incorrecto.";
    }
  });

  actualizarVistaBloqueo();
}

function poblarSelectReferenciasReclamo() {
  const selTipo = document.getElementById("rcl-tipo");
  const selRef = document.getElementById("rcl-referencia");
  if (!selTipo || !selRef) return;

  const tipo = selTipo.value || "venta";
  selRef.innerHTML = "";

  const lista = tipo === "compra" ? AppState.compras : AppState.ventas;
  if (lista.length === 0) {
    const opt = document.createElement("option");
    opt.value = "SIN-REF";
    opt.textContent = "Sin registros disponibles";
    selRef.appendChild(opt);
    return;
  }

  lista.forEach((item) => {
    const opt = document.createElement("option");
    opt.value = item.id;
    opt.textContent =
      tipo === "compra"
        ? `${item.id} · ${item.producto} (${item.proveedorNombre})`
        : `${item.id} · ${item.producto} (${item.clienteNombre})`;
    selRef.appendChild(opt);
  });
}

function initReclamosEvents() {
  document.getElementById("rcl-tipo")?.addEventListener("change", poblarSelectReferenciasReclamo);

  document.getElementById("form-reclamo")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const tipo = document.getElementById("rcl-tipo").value;
    const referenciaId = document.getElementById("rcl-referencia").value || "SIN-REF";
    const kilosAfectados = Number(document.getElementById("rcl-kilos").value || 0);
    const monto = Number(document.getElementById("rcl-monto").value || 0);
    const motivo = document.getElementById("rcl-motivo").value.trim();

    if (!motivo) return;

    AppState.reclamos.unshift({
      id: uid("rcl"),
      fecha: hoyISO(),
      tipo,
      referenciaId,
      kilosAfectados,
      monto,
      motivo
    });

    e.target.reset();
    poblarSelectReferenciasReclamo();
    saveState();
    renderTodo();
  });
}

function renderReclamos() {
  poblarSelectReferenciasReclamo();
  const tbody = document.getElementById("reclamos-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  AppState.reclamos.forEach((r) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${r.fecha}</td>
      <td><span class="semaforo semaforo-amarillo">${r.tipo}</span><br><small>${r.referenciaId}</small></td>
      <td>${r.motivo}</td>
      <td>${fmtMoney(r.kilosAfectados)} kg · <strong>${fmtUSD(r.monto)}</strong></td>
      <td><button type="button" class="btn-danger-outline btn-del-rcl">Eliminar</button></td>
    `;
    tr.querySelector(".btn-del-rcl").addEventListener("click", () => {
      if (confirm("¿Eliminar este reclamo?")) {
        AppState.reclamos = AppState.reclamos.filter((x) => x.id !== r.id);
        saveState();
        renderTodo();
      }
    });
    tbody.appendChild(tr);
  });
}

function poblarSelectContactosChat() {
  const sel = document.getElementById("chat-contacto");
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML = "";

  const contactos = [
    ...AppState.proveedores.map((p) => ({ id: p.id, label: `Proveedor: ${p.nombreTienda}` })),
    ...AppState.clientes.map((c) => ({ id: c.id, label: `Cliente: ${c.nombreApellidos}` }))
  ];

  if (contactos.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "Registre proveedores o clientes para chatear";
    sel.appendChild(opt);
    return;
  }

  contactos.forEach((ct) => {
    const opt = document.createElement("option");
    opt.value = ct.id;
    opt.textContent = ct.label;
    sel.appendChild(opt);
  });

  if (prev && Array.from(sel.options).some((o) => o.value === prev)) {
    sel.value = prev;
  }
}

function renderChat() {
  poblarSelectContactosChat();
  const sel = document.getElementById("chat-contacto");
  const box = document.getElementById("chat-mensajes-box");
  if (!sel || !box) return;

  const contactoId = sel.value;
  box.innerHTML = "";

  const filtrados = AppState.mensajes.filter(
    (m) => !contactoId || m.destinatarioId === contactoId || m.remitenteId === contactoId
  );

  if (filtrados.length === 0) {
    box.innerHTML = `<p class="muted">No hay mensajes aún en esta conversación.</p>`;
    return;
  }

  filtrados.forEach((m) => {
    const div = document.createElement("div");
    const esMio = m.remitenteId === CONFIG.MEDIDOR_ID;
    div.className = `chat-msg ${esMio ? "enviado" : "recibido"}`;
    div.innerHTML = `<div>${m.texto}</div><small style="opacity:0.75;">${m.fechaHora || ""}</small>`;
    box.appendChild(div);
  });
  box.scrollTop = box.scrollHeight;
}

function initChatEvents() {
  document.getElementById("chat-contacto")?.addEventListener("change", renderChat);

  document.getElementById("form-chat")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const sel = document.getElementById("chat-contacto");
    const input = document.getElementById("chat-texto");
    const texto = (input?.value || "").trim();
    const destId = sel?.value || "";
    const destLabel = sel?.selectedOptions?.[0]?.textContent || "Contacto";

    if (!texto) return;

    const msg = {
      id: uid("msg"),
      fechaHora: ahoraTimeStr(),
      remitenteId: CONFIG.MEDIDOR_ID,
      destinatarioId: destId,
      destinatarioNombre: destLabel,
      texto
    };

    AppState.mensajes.push(msg);
    if (input) input.value = "";
    saveState();
    renderChat();

    await apiCall({
      action: "enviarMensaje",
      datos: msg
    });
  });
}

function iniciarGeolocalizacion() {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      AppState.coords = {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6))
      };
      saveState();
      if (typeof refrescarMapa === "function") refrescarMapa();
    },
    () => {},
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

function renderTodo() {
  if (typeof renderMercancia === "function") renderMercancia();
  if (typeof renderProveedores === "function") renderProveedores();
  if (typeof renderClientes === "function") renderClientes();
  if (typeof renderCompras === "function") renderCompras();
  if (typeof renderVentas === "function") renderVentas();
  if (typeof renderDeposito === "function") renderDeposito();
  if (typeof renderBalanceYGastos === "function") renderBalanceYGastos();
  if (typeof renderVehiculos === "function") renderVehiculos();
  renderReclamos();
  renderChat();

  if (typeof renderSelectProveedoresCompra === "function") renderSelectProveedoresCompra();
  if (typeof renderSelectClientesVenta === "function") renderSelectClientesVenta();
  if (typeof calcularVistaCompra === "function") calcularVistaCompra();
  if (typeof calcularVistaVenta === "function") calcularVistaVenta();
  if (typeof refrescarMapa === "function") refrescarMapa();
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => setSeccionActiva(btn.dataset.section));
  });

  document.getElementById("btn-toggle-sidebar")?.addEventListener("click", () => {
    document.getElementById("sidebar")?.classList.toggle("open");
  });

  const hoy = hoyISO();
  const abonoFecha = document.getElementById("vta-abono-fecha");
  const gastoFecha = document.getElementById("gasto-fecha");
  const vehVenc = document.getElementById("veh-vencimiento");
  const vehMtto = document.getElementById("veh-mantenimiento");
  if (abonoFecha && !abonoFecha.value) abonoFecha.value = hoy;
  if (gastoFecha && !gastoFecha.value) gastoFecha.value = hoy;
  if (vehVenc && !vehVenc.value) vehVenc.value = hoy;
  if (vehMtto && !vehMtto.value) vehMtto.value = hoy;

  refrescarTimeEstatico();
  initBloqueoApp();
  initReclamosEvents();
  initChatEvents();
  renderTodo();
  setSeccionActiva(AppState.seccionActiva || "mercancia");
  iniciarGeolocalizacion();
});
