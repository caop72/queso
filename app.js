const CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbxjVyma7PX1WTBxufZ2b1k4Lia2bKkOQpR4z2tkpESXSWp9AbL-_qBg689uJLSdZ0Oz/exec",
  STORAGE_KEY: "queso_artesanal_state_v5",
  MEDIDOR_ID: "USR-0002-861",
  MEDIDOR_PIN: "1234"
};

const DEFAULT_CATALOGO_MERCANCIA = [
  {
    id: "rub-duro",
    nombre: "Queso Duro",
    unidadesCompra: ["Paño", "Piezas"],
    unidadesVenta: ["Paño", "Piezas", "kg detallados"],
    permiteDetallado: true
  },
  {
    id: "rub-arepero",
    nombre: "Queso Arepero",
    unidadesCompra: ["Paño", "Piezas"],
    unidadesVenta: ["Paño", "Piezas", "kg detallados"],
    permiteDetallado: true
  },
  {
    id: "rub-mozarela",
    nombre: "Queso Mozarela",
    unidadesCompra: ["Paño", "Piezas"],
    unidadesVenta: ["Paño", "Piezas", "kg detallados"],
    permiteDetallado: true
  }
];

const DEFAULT_UNIDADES_COMPRA = ["Paño", "Piezas", "Caja"];
const DEFAULT_UNIDADES_VENTA = ["Paño", "Piezas", "kg detallados", "Cartón", "Unidades"];

const AppState = {
  unlocked: false,
  sesion: {
    id_usuario: CONFIG.MEDIDOR_ID,
    pin: CONFIG.MEDIDOR_PIN
  },
  coords: {
    lat: 8.9114,
    lng: -67.3589
  },
  catalogoMercancia: JSON.parse(JSON.stringify(DEFAULT_CATALOGO_MERCANCIA)),
  unidadesCompraCatalogo: [...DEFAULT_UNIDADES_COMPRA],
  unidadesVentaCatalogo: [...DEFAULT_UNIDADES_VENTA],
  proveedores: [],
  clientes: [],
  compras: [],
  ventas: [],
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
    }
  } catch (e) {
    console.warn("Error cargando estado local:", e);
  }

  if (!Array.isArray(AppState.catalogoMercancia) || AppState.catalogoMercancia.length === 0) {
    AppState.catalogoMercancia = JSON.parse(JSON.stringify(DEFAULT_CATALOGO_MERCANCIA));
  }
  if (!Array.isArray(AppState.unidadesCompraCatalogo) || AppState.unidadesCompraCatalogo.length === 0) {
    AppState.unidadesCompraCatalogo = [...DEFAULT_UNIDADES_COMPRA];
  }
  if (!Array.isArray(AppState.unidadesVentaCatalogo) || AppState.unidadesVentaCatalogo.length === 0) {
    AppState.unidadesVentaCatalogo = [...DEFAULT_UNIDADES_VENTA];
  }
  if (!Array.isArray(AppState.proveedores)) AppState.proveedores = [];
  if (!Array.isArray(AppState.clientes)) AppState.clientes = [];
  if (!Array.isArray(AppState.compras)) AppState.compras = [];
  if (!Array.isArray(AppState.ventas)) AppState.ventas = [];
  if (!Array.isArray(AppState.gastos)) AppState.gastos = [];
  if (!Array.isArray(AppState.reclamos)) AppState.reclamos = [];
  if (!Array.isArray(AppState.vehiculos)) AppState.vehiculos = [];
  if (!Array.isArray(AppState.mensajes)) AppState.mensajes = [];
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

function ahoraISO() {
  return new Date().toISOString();
}

function fmtMoney(n) {
  const val = Number(n || 0);
  return val.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtUSD(n) {
  return `$${fmtMoney(n)}`;
}

function uid(prefix = "id") {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

function getNombresRubrosMercancia() {
  return AppState.catalogoMercancia.map((r) => r.nombre);
}

function getConfigRubro(nombreRubro) {
  const limpio = String(nombreRubro || "").trim().toLowerCase();
  return (
    AppState.catalogoMercancia.find((r) => r.nombre.toLowerCase() === limpio) || {
      id: "rub-gen",
      nombre: nombreRubro || "Producto",
      unidadesCompra: [...AppState.unidadesCompraCatalogo],
      unidadesVenta: [...AppState.unidadesVentaCatalogo],
      permiteDetallado: true
    }
  );
}

function refrescarTimeEstatico() {
  const timeStr = ahoraTimeStr();
  const cmpBadge = document.getElementById("compra-time-badge");
  const vtaBadge = document.getElementById("venta-time-badge");
  const cmpInput = document.getElementById("cmp-time");
  const vtaInput = document.getElementById("vta-time");

  if (cmpBadge) cmpBadge.textContent = `Time: ${timeStr}`;
  if (vtaBadge) vtaBadge.textContent = `Time: ${timeStr}`;
  if (cmpInput) cmpInput.value = timeStr;
  if (vtaInput) vtaInput.value = timeStr;
}

function capturarCoordenadasSilenciosas() {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      AppState.coords = {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6))
      };
      saveState();
    },
    () => {},
    { enableHighAccuracy: false, maximumAge: 60000, timeout: 8000 }
  );
}

async function apiCall(payload) {
  if (!CONFIG.API_URL || CONFIG.API_URL.includes("REEMPLAZAR")) {
    return { ok: true, localOnly: true };
  }
  try {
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
  } catch (e) {
    console.warn("Envío directo a backend sin conexión o pendiente:", e);
    return { ok: false, offline: true };
  }
}

function renderTodo() {
  if (typeof renderMercancia === "function") renderMercancia();
  if (typeof renderProveedores === "function") renderProveedores();
  if (typeof renderSelectProveedoresCompra === "function") renderSelectProveedoresCompra();
  if (typeof renderCompras === "function") renderCompras();
  if (typeof renderDeposito === "function") renderDeposito();
  if (typeof renderChecklistProductosCliente === "function") renderChecklistProductosCliente();
  if (typeof renderClientes === "function") renderClientes();
  if (typeof renderSelectClientesVenta === "function") renderSelectClientesVenta();
  if (typeof renderProductosYIdsVenta === "function") renderProductosYIdsVenta();
  if (typeof renderVentas === "function") renderVentas();
  if (typeof renderBalanceYGastos === "function") renderBalanceYGastos();
  if (typeof renderReclamos === "function") renderReclamos();
  if (typeof renderVehiculos === "function") renderVehiculos();
  if (typeof renderChatSelect === "function") renderChatSelect();
  if (typeof renderMensajesChat === "function") renderMensajesChat();
  if (typeof renderMapa === "function") renderMapa();
}

function initNavigation() {
  const titles = {
    mercancia: "Mercancía",
    proveedores: "Proveedores",
    compra: "Compra",
    deposito: "Depósito",
    clientes: "Cliente",
    venta: "Venta",
    balance: "Balance y Gastos",
    mapa: "Mapa y Rutas",
    chat: "Chat Privado",
    reclamos: "Quejas y Reclamos",
    vehiculos: "Vehículos y Pólizas"
  };

  document.querySelectorAll(".nav-btn[data-tab]").forEach((btn) => {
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
      refrescarTimeEstatico();
      renderTodo();

      if (tab === "mapa" && typeof redibujarMapa === "function") {
        setTimeout(redibujarMapa, 120);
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
      refrescarTimeEstatico();
      renderTodo();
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
  capturarCoordenadasSilenciosas();
  refrescarTimeEstatico();

  const gastoFecha = document.getElementById("gasto-fecha");
  const abnFecha = document.getElementById("abn-fecha");
  const vtaAbnFecha = document.getElementById("vta-abono-fecha");
  const vehVenc = document.getElementById("veh-vencimiento");
  const vehMtto = document.getElementById("veh-mantenimiento");

  if (gastoFecha) gastoFecha.value = hoyISO();
  if (abnFecha) abnFecha.value = hoyISO();
  if (vtaAbnFecha) vtaAbnFecha.value = hoyISO();
  if (vehVenc) vehVenc.value = hoyISO();
  if (vehMtto) vehMtto.value = hoyISO();

  if (AppState.unlocked) {
    document.getElementById("login-screen")?.classList.add("hidden");
    document.getElementById("app-shell")?.classList.remove("hidden");
  }

  renderTodo();
});
