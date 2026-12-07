const CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbxjVyma7PX1WTBxufZ2b1k4Lia2bKkOQpR4z2tkpESXSWp9AbL-_qBg689uJLSdZ0Oz/exec",
  STORAGE_KEY: "queso_guarico_state_v2",
  MEDIDOR_ID: "USR-0002-861",
  MEDIDOR_PIN: "1234",
  TASA_DEFECTO: 48.5
};

const DEFAULT_UNIDADES = ["paño", "pieza", "bandeja", "cesta", "kg", "unidad"];

const DEFAULT_PRODUCTS = [
  {
    id: "prod-duro",
    nombre: "Queso Duro",
    modalidad: "peso_variable",
    unidadMedida: "paño",
    precioCompraUsd: 3.6,
    precioVentaUsd: 4.5,
    tasaReferencia: CONFIG.TASA_DEFECTO
  },
  {
    id: "prod-arepero",
    nombre: "Queso Arepero",
    modalidad: "unidad_estandar",
    unidadMedida: "bandeja",
    precioCompraUsd: 3.9,
    precioVentaUsd: 4.85,
    tasaReferencia: CONFIG.TASA_DEFECTO
  },
  {
    id: "prod-mozzarella",
    nombre: "Queso Mozzarella",
    modalidad: "unidad_estandar",
    unidadMedida: "cesta",
    precioCompraUsd: 4.4,
    precioVentaUsd: 5.4,
    tasaReferencia: CONFIG.TASA_DEFECTO
  }
];

const AppState = {
  unlocked: false,
  sesion: {
    id_usuario: CONFIG.MEDIDOR_ID,
    pin: CONFIG.MEDIDOR_PIN
  },
  tasaDia: CONFIG.TASA_DEFECTO,
  gps: { lat: 8.9114, lng: -67.3589, zona: "San Juan de los Morros / Guárico", ok: false },
  unidadesMedida: [...DEFAULT_UNIDADES],
  personas: [],
  productos: [...DEFAULT_PRODUCTS],
  compras: [],
  ventas: [],
  mermas: [],
  gastos: [],
  reclamos: [],
  vehiculos: [],
  mensajes: []
};

function loadState() {
  try {
    const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      Object.assign(AppState, parsed);
      if (!AppState.sesion || !AppState.sesion.id_usuario) {
        AppState.sesion = { id_usuario: CONFIG.MEDIDOR_ID, pin: CONFIG.MEDIDOR_PIN };
      }
      if (!Number(AppState.tasaDia) || Number(AppState.tasaDia) <= 0) {
        AppState.tasaDia = CONFIG.TASA_DEFECTO;
      }
      if (!Array.isArray(AppState.unidadesMedida) || AppState.unidadesMedida.length === 0) {
        AppState.unidadesMedida = [...DEFAULT_UNIDADES];
      }
      if (!Array.isArray(AppState.productos) || AppState.productos.length === 0) {
        AppState.productos = [...DEFAULT_PRODUCTS];
      }
      if (!Array.isArray(AppState.mermas)) {
        AppState.mermas = [];
      }
      if (!Array.isArray(AppState.mensajes)) {
        AppState.mensajes = [];
      }
    }
  } catch (e) {
    console.warn("Error cargando estado local:", e);
  }
}

function saveState() {
  try {
    localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(AppState));
  } catch (e) {
    console.warn("Error guardando estado local:", e);
  }
}

function hoyISO() {
  return new Date().toISOString().slice(0, 10);
}

function fmtMoney(n) {
  const val = Number(n || 0);
  return val.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtUSD(n) {
  return `$${fmtMoney(n)}`;
}

function fmtBs(n) {
  return `${fmtMoney(n)} Bs.`;
}

function uid(prefix = "id") {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

function actualizarBadgesCapturaAuto() {
  const fechaEl = document.getElementById("op-fecha");
  const fechaBadge = document.getElementById("auto-fecha-badge");
  const gpsBadge = document.getElementById("auto-gps-badge");
  const fotoBadge = document.getElementById("auto-foto-badge");

  if (fechaBadge) {
    fechaBadge.textContent = `Fecha: ${fechaEl?.value || hoyISO()}`;
  }
  if (gpsBadge) {
    gpsBadge.textContent = `GPS: ${AppState.gps.zona} (${AppState.gps.lat}, ${AppState.gps.lng})`;
    gpsBadge.className = AppState.gps.ok ? "pill pill-ok" : "pill pill-neutral";
  }
  if (fotoBadge && typeof OperacionDraft !== "undefined") {
    fotoBadge.textContent = OperacionDraft.fotoBase64 ? "Foto: Capturada ✓" : "Foto: Auto al adjuntar";
    fotoBadge.className = OperacionDraft.fotoBase64 ? "pill pill-ok" : "pill pill-neutral";
  }
}

function iniciarGPS() {
  const pill = document.getElementById("gps-indicator");
  actualizarBadgesCapturaAuto();

  if (!navigator.geolocation) {
    if (pill) pill.textContent = "GPS: Manual/Guárico";
    return;
  }

  navigator.geolocation.watchPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      AppState.gps = {
        lat: Number(latitude.toFixed(6)),
        lng: Number(longitude.toFixed(6)),
        zona: detectarZonaGuarico(latitude, longitude),
        ok: true
      };
      if (pill) {
        pill.textContent = `GPS: ${AppState.gps.zona}`;
        pill.className = "pill pill-ok";
      }
      actualizarBadgesCapturaAuto();
      saveState();
    },
    () => {
      if (pill) {
        pill.textContent = `GPS: ${AppState.gps.zona}`;
        pill.className = "pill pill-neutral";
      }
      actualizarBadgesCapturaAuto();
    },
    { enableHighAccuracy: true, maximumAge: 30000, timeout: 10000 }
  );
}

function detectarZonaGuarico(lat, lng) {
  if (lat > 9.55) return "Eje Norte / Guárico";
  if (lat < 8.35) return "Eje Sur / Camaguán-Calabozo";
  if (lng < -67.5) return "Eje Occidental / Calabozo";
  if (lng > -66.2) return "Eje Oriental / Valle de la Pascua";
  return "Eje Central / Guárico";
}

function calcularMetricasContraparte(persona) {
  const ops = [
    ...AppState.compras.filter((c) => c.contraparteId === persona.id).map((x) => x.fecha),
    ...AppState.ventas.filter((v) => v.contraparteId === persona.id).map((x) => x.fecha)
  ]
    .filter(Boolean)
    .sort();

  if (ops.length === 0) {
    return {
      frecuenciaTexto: "Sin historial",
      cicloDias: 7,
      estado: "amarillo",
      etiqueta: "Nuevo / Sin ciclo"
    };
  }

  let cicloDias = 7;
  if (ops.length >= 2) {
    const diffs = [];
    for (let i = 1; i < ops.length; i++) {
      const d1 = new Date(ops[i - 1]);
      const d2 = new Date(ops[i]);
      const diff = Math.max(1, Math.round((d2 - d1) / 86400000));
      diffs.push(diff);
    }
    cicloDias = Math.max(1, Math.round(diffs.reduce((a, b) => a + b, 0) / diffs.length));
  }

  const ultimaFecha = new Date(ops[ops.length - 1]);
  const diasDesdeUltima = Math.max(0, Math.floor((new Date() - ultimaFecha) / 86400000));

  let estado = "verde";
  let etiqueta = "Al día";

  if (diasDesdeUltima > cicloDias * 1.35) {
    estado = "rojo";
    etiqueta = `Retrasado (${diasDesdeUltima}d / ${cicloDias}d)`;
  } else if (diasDesdeUltima >= cicloDias * 0.85) {
    estado = "amarillo";
    etiqueta = `Próximo (${diasDesdeUltima}d / ${cicloDias}d)`;
  } else {
    estado = "verde";
    etiqueta = `Al día (${diasDesdeUltima}d / ${cicloDias}d)`;
  }

  return {
    frecuenciaTexto: `Cada ~${cicloDias} días (${ops.length} op.)`,
    cicloDias,
    estado,
    etiqueta
  };
}

async function apiCall(payload) {
  if (!CONFIG.API_URL || CONFIG.API_URL.includes("REEMPLAZAR")) {
    return { ok: true, localOnly: true };
  }
  const cuerpo = {
    id_usuario: AppState.sesion?.id_usuario || CONFIG.MEDIDOR_ID,
    pin: AppState.sesion?.pin || CONFIG.MEDIDOR_PIN,
    ...payload
  };
  const resp = await fetch(CONFIG.API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(cuerpo)
  });
  return await resp.json();
}

async function sincronizarTodo() {
  const pill = document.getElementById("sync-indicator");
  if (pill) {
    pill.textContent = "Cargando...";
    pill.className = "pill pill-neutral";
  }

  try {
    const resp = await fetch(CONFIG.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "syncAll",
        id_usuario: AppState.sesion?.id_usuario || CONFIG.MEDIDOR_ID,
        pin: AppState.sesion?.pin || CONFIG.MEDIDOR_PIN
      })
    });

    const data = await resp.json();
    if (data.status === "error" || data.ok === false) {
      throw new Error(data.mensaje || "Error en sincronización");
    }

    const remoto = data.state || data.datos || {};

    AppState.personas = Array.isArray(remoto.personas) ? remoto.personas : [];
    if (Array.isArray(remoto.productos) && remoto.productos.length > 0) {
      AppState.productos = remoto.productos;
    } else if (!Array.isArray(AppState.productos) || AppState.productos.length === 0) {
      AppState.productos = [...DEFAULT_PRODUCTS];
    }
    if (Array.isArray(remoto.unidadesMedida) && remoto.unidadesMedida.length > 0) {
      AppState.unidadesMedida = remoto.unidadesMedida;
    }
    AppState.compras = Array.isArray(remoto.compras) ? remoto.compras : [];
    AppState.ventas = Array.isArray(remoto.ventas) ? remoto.ventas : [];
    AppState.mermas = Array.isArray(remoto.mermas) ? remoto.mermas : [];
    AppState.gastos = Array.isArray(remoto.gastos) ? remoto.gastos : [];
    AppState.reclamos = Array.isArray(remoto.reclamos) ? remoto.reclamos : [];
    AppState.vehiculos = Array.isArray(remoto.vehiculos) ? remoto.vehiculos : [];
    AppState.mensajes = Array.isArray(remoto.mensajes) ? remoto.mensajes : AppState.mensajes;

    saveState();
    if (typeof renderTodo === "function") renderTodo();

    if (pill) {
      const total = AppState.compras.length + AppState.ventas.length;
      pill.textContent = `Listo (${total})`;
      pill.className = "pill pill-ok";
    }
  } catch (e) {
    console.error("Error al leer desde Sheets:", e);
    if (pill) {
      pill.textContent = "Sin conexión";
      pill.className = "pill pill-neutral";
    }
  }
}

function renderTodo() {
  if (typeof renderPersonas === "function") renderPersonas();
  if (typeof renderSelectContraparteOperacion === "function") renderSelectContraparteOperacion();
  if (typeof renderFiltroContraparteHistorial === "function") renderFiltroContraparteHistorial();
  if (typeof renderSelectsProductos === "function") renderSelectsProductos();
  if (typeof renderCatalogoProductos === "function") renderCatalogoProductos();
  if (typeof renderOperaciones === "function") renderOperaciones();
  if (typeof renderBalanceYGastos === "function") renderBalanceYGastos();
  if (typeof renderReclamos === "function") renderReclamos();
  if (typeof renderVehiculos === "function") renderVehiculos();
  if (typeof renderChatSelect === "function") renderChatSelect();
  if (typeof renderMensajesChat === "function") renderMensajesChat();
  if (typeof renderMapa === "function") renderMapa();
  if (typeof renderGraficosReclamos === "function") renderGraficosReclamos();
}

function initNavigation() {
  const titles = {
    operaciones: "Compra y Despacho",
    productos: "Productos",
    balance: "Balance y Gastos",
    personas: "Personas y PIN",
    mapa: "Mapa y Rutas",
    chat: "Chat Privado",
    reclamos: "Quejas y Reclamos",
    vehiculos: "Vehículos y Pólizas"
  };

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));

      btn.classList.add("active");
      const panel = document.getElementById(`tab-${tab}`);
      if (panel) panel.classList.add("active");

      const titleEl = document.getElementById("active-section-title");
      if (titleEl) titleEl.textContent = titles[tab] || tab;

      document.getElementById("sidebar")?.classList.remove("open");

      if (tab === "mapa" && typeof redibujarMapa === "function") {
        setTimeout(redibujarMapa, 120);
      }
      if (tab === "balance" && typeof renderBalanceYGastos === "function") {
        renderBalanceYGastos();
      }
      if (tab === "productos" && typeof renderCatalogoProductos === "function") {
        renderCatalogoProductos();
      }
      if (tab === "reclamos" && typeof renderGraficosReclamos === "function") {
        setTimeout(renderGraficosReclamos, 100);
      }
    });
  });

  document.getElementById("btn-toggle-nav")?.addEventListener("click", () => {
    document.getElementById("sidebar")?.classList.toggle("open");
  });

  document.getElementById("btn-lock-app")?.addEventListener("click", () => {
    AppState.unlocked = false;
    saveState();
    document.getElementById("app-shell").classList.add("hidden");
    document.getElementById("login-screen").classList.remove("hidden");
    document.getElementById("pin-input").value = "";
  });

  document.getElementById("btn-sync-now")?.addEventListener("click", sincronizarTodo);
}

function initLogin() {
  const pinInput = document.getElementById("pin-input");
  const statusEl = document.getElementById("login-status");

  document.querySelectorAll(".key-btn[data-key]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (pinInput.value.length < 4) {
        pinInput.value += btn.dataset.key;
      }
    });
  });

  document.getElementById("btn-clear-pin")?.addEventListener("click", () => {
    pinInput.value = "";
    statusEl.textContent = "";
  });

  document.getElementById("btn-login")?.addEventListener("click", () => {
    if (pinInput.value === CONFIG.MEDIDOR_PIN) {
      AppState.unlocked = true;
      AppState.sesion = { id_usuario: CONFIG.MEDIDOR_ID, pin: pinInput.value };
      saveState();
      statusEl.textContent = "";
      document.getElementById("login-screen").classList.add("hidden");
      document.getElementById("app-shell").classList.remove("hidden");
      renderTodo();
      sincronizarTodo();
      if (typeof redibujarMapa === "function") setTimeout(redibujarMapa, 150);
    } else {
      statusEl.textContent = "PIN incorrecto. Intente nuevamente.";
      pinInput.value = "";
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  loadState();
  initLogin();
  initNavigation();
  iniciarGPS();

  const opFecha = document.getElementById("op-fecha");
  const opTasa = document.getElementById("op-tasa-dia");
  const prodTasa = document.getElementById("prod-tasa-referencia");
  const gastoFecha = document.getElementById("gasto-fecha");
  const vehVenc = document.getElementById("veh-vencimiento");
  const vehMtto = document.getElementById("veh-mantenimiento");

  if (opFecha) opFecha.value = hoyISO();
  if (opTasa) opTasa.value = String(AppState.tasaDia || CONFIG.TASA_DEFECTO);
  if (prodTasa) prodTasa.value = String(AppState.tasaDia || CONFIG.TASA_DEFECTO);
  if (gastoFecha) gastoFecha.value = hoyISO();
  if (vehVenc) vehVenc.value = hoyISO();
  if (vehMtto) vehMtto.value = hoyISO();

  if (AppState.unlocked) {
    document.getElementById("login-screen")?.classList.add("hidden");
    document.getElementById("app-shell")?.classList.remove("hidden");
  }

  renderTodo();
  sincronizarTodo();
});
