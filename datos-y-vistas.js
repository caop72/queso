window.CONFIG = window.CONFIG || {
  API_URL: "",
  MEDIDOR_ID: "USR-0002",
  MEDIDOR_PIN: "1234"
};

const STORAGE_KEY_STATE = "la_quesera_state_v1";
const STORAGE_KEY_BACKUP = "la_quesera_state_backup_v1";
const STORAGE_KEY_QUEUE = "la_quesera_pendiente_sync_v1";

window.AppState = window.AppState || {
  pinAcceso: "1234",
  tasaCambio: 48.5,
  coords: { lat: 9.9115, lng: -67.3536 },
  mediadorCoords: null,
  catalogoMercancia: [
    {
      nombre: "Queso Duro Llanero",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Queso Arepero",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Queso Mozarela",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Queso Blanco Semiduro",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Queso de Mano",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Queso Guayanés",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Queso Telita",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Cuajada Fresca",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Nata Artesanal",
      unidadesCompra: ["Caja", "Piezas"],
      unidadesVenta: ["kg detallados", "Piezas"],
      permiteDetallado: true
    },
    {
      nombre: "Huevos Criollos",
      unidadesCompra: ["Caja"],
      unidadesVenta: ["Cartón", "Unidades"],
      permiteDetallado: false
    }
  ],
  unidadesCompraCatalogo: ["Paño", "Piezas", "Caja", "Unidad"],
  unidadesVentaCatalogo: ["Paño", "Piezas", "kg detallados", "Cartón", "Unidades"],
  proveedores: [],
  clientes: [],
  compras: [],
  ventas: [],
  gastos: [],
  mermas: [],
  reclamos: [],
  vehiculos: [],
  mensajes: []
};

let _fotoCompraDataUrl = "";
let _actividadEnfocadaId = "";
let _destinoRutaActivo = null;

function uid(pref = "id") {
  return `${pref}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function hoyISO() {
  return new Date().toISOString().slice(0, 10);
}

function ahoraTexto() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hora = d.toLocaleTimeString("es-VE", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
  return `${dd}/${mm}/${yyyy}, ${hora}`;
}

function fmtNum(n, dec = 2) {
  const num = Number(n) || 0;
  return num.toLocaleString("es-VE", {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec
  });
}

function fmtUSD(n) {
  const num = Number(n) || 0;
  return `$${fmtNum(num, 2)}`;
}

function getNombresRubrosMercancia() {
  return (window.AppState.catalogoMercancia || [])
    .map((r) => String(r.nombre || "").trim())
    .filter(Boolean);
}

function leerColaPendiente() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_QUEUE);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

function guardarColaPendiente(cola) {
  try {
    localStorage.setItem(STORAGE_KEY_QUEUE, JSON.stringify(cola));
  } catch (_) {}
  actualizarBadgesRed();
}

function encolarOperacionOffline(operacion) {
  const cola = leerColaPendiente();
  cola.push({
    ...operacion,
    encoladoEn: new Date().toISOString()
  });
  guardarColaPendiente(cola);
}

function actualizarBadgesRed() {
  const online = navigator.onLine;
  const badgeRed = document.getElementById("estado-conexion-badge");
  const badgeCola = document.getElementById("estado-cola-badge");
  const cola = leerColaPendiente();

  if (badgeRed) {
    badgeRed.textContent = online ? "En línea" : "Sin señal (Offline)";
    badgeRed.className = `semaforo ${online ? "semaforo-verde" : "semaforo-amarillo"}`;
  }
  if (badgeCola) {
    badgeCola.textContent = `Pendientes: ${cola.length}`;
  }
}

function guardarRespaldoSeguro() {
  try {
    const tieneDatos =
      (AppState.compras && AppState.compras.length > 0) ||
      (AppState.ventas && AppState.ventas.length > 0) ||
      (AppState.proveedores && AppState.proveedores.length > 0) ||
      (AppState.clientes && AppState.clientes.length > 0);
    if (tieneDatos) {
      localStorage.setItem(STORAGE_KEY_BACKUP, JSON.stringify(window.AppState));
    }
  } catch (_) {}
}

function rescatarRespaldoSiEstaVacio() {
  const vacio =
    (!AppState.compras || AppState.compras.length === 0) &&
    (!AppState.ventas || AppState.ventas.length === 0) &&
    (!AppState.proveedores || AppState.proveedores.length === 0) &&
    (!AppState.clientes || AppState.clientes.length === 0);

  if (!vacio) return;

  try {
    const rawBackup = localStorage.getItem(STORAGE_KEY_BACKUP);
    if (!rawBackup) return;
    const bak = JSON.parse(rawBackup);
    if (bak && typeof bak === "object") {
      [
        "compras",
        "ventas",
        "proveedores",
        "clientes",
        "gastos",
        "reclamos",
        "vehiculos",
        "mensajes",
        "mermas",
        "catalogoMercancia"
      ].forEach((k) => {
        if (Array.isArray(bak[k]) && bak[k].length > 0) {
          AppState[k] = bak[k];
        }
      });
      saveState();
    }
  } catch (_) {}
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(window.AppState));
    guardarRespaldoSeguro();
  } catch (_) {}
}

function cargarStateLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STATE);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      window.AppState = { ...window.AppState, ...parsed };
    }
  } catch (_) {}
}

function eliminarBotonesMasProhibidos() {
  document.getElementById("btn-cmp-add-unidad")?.remove();
  document.getElementById("btn-vta-add-unidad")?.remove();
}

function asegurarCatalogosBase() {
  const s = window.AppState;
  if (!s || typeof s !== "object") return;

  s.pinAcceso = s.pinAcceso || "1234";
  s.tasaCambio = Number(s.tasaCambio) > 0 ? Number(s.tasaCambio) : 48.5;
  s.coords = s.coords || { lat: 9.9115, lng: -67.3536 };

  if (!Array.isArray(s.catalogoMercancia) || s.catalogoMercancia.length === 0) {
    s.catalogoMercancia = [
      {
        nombre: "Queso Duro Llanero",
        unidadesCompra: ["Paño", "Piezas"],
        unidadesVenta: ["Paño", "Piezas", "kg detallados"],
        permiteDetallado: true
      },
      {
        nombre: "Queso Arepero",
        unidadesCompra: ["Paño", "Piezas"],
        unidadesVenta: ["Paño", "Piezas", "kg detallados"],
        permiteDetallado: true
      }
    ];
  }

  if (!Array.isArray(s.unidadesCompraCatalogo) || s.unidadesCompraCatalogo.length === 0) {
    s.unidadesCompraCatalogo = ["Paño", "Piezas", "Caja", "Unidad"];
  }

  if (!Array.isArray(s.unidadesVentaCatalogo) || s.unidadesVentaCatalogo.length === 0) {
    s.unidadesVentaCatalogo = ["Paño", "Piezas", "kg detallados", "Cartón", "Unidades"];
  }

  s.proveedores = Array.isArray(s.proveedores) ? s.proveedores : [];
  s.clientes = Array.isArray(s.clientes) ? s.clientes : [];
  s.compras = Array.isArray(s.compras) ? s.compras : [];
  s.ventas = Array.isArray(s.ventas) ? s.ventas : [];
  s.gastos = Array.isArray(s.gastos) ? s.gastos : [];
  s.mermas = Array.isArray(s.mermas) ? s.mermas : [];
  s.reclamos = Array.isArray(s.reclamos) ? s.reclamos : [];
  s.vehiculos = Array.isArray(s.vehiculos) ? s.vehiculos : [];
  s.mensajes = Array.isArray(s.mensajes) ? s.mensajes : [];
}

window.obtenerProductosDisponiblesParaCliente = function obtenerProductosDisponiblesParaCliente() {
  const desdeCompras = (AppState.compras || []).map((c) => c.producto).filter(Boolean);
  const desdeCatalogo = getNombresRubrosMercancia();
  return Array.from(new Set([...desdeCompras, ...desdeCatalogo]));
};

function registrarRubroEnCatalogo(nombre, unidadesCompraArr, unidadesVentaArr, permiteDetallado) {
  const limpio = String(nombre || "").trim();
  if (!limpio) return;
  const esQuesoDuro = limpio.toLowerCase() === "queso duro";

  const uCompra = esQuesoDuro
    ? ["Paño"]
    : Array.isArray(unidadesCompraArr) && unidadesCompraArr.length > 0
      ? unidadesCompraArr
      : ["Paño"];

  const uVenta =
    Array.isArray(unidadesVentaArr) && unidadesVentaArr.length > 0
      ? unidadesVentaArr
      : ["Paño", "kg detallados"];

  uCompra.forEach((u) => {
    if (!AppState.unidadesCompraCatalogo.some((x) => x.toLowerCase() === u.toLowerCase())) {
      AppState.unidadesCompraCatalogo.push(u);
    }
  });

  uVenta.forEach((u) => {
    if (!AppState.unidadesVentaCatalogo.some((x) => x.toLowerCase() === u.toLowerCase())) {
      AppState.unidadesVentaCatalogo.push(u);
    }
  });

  const idx = (AppState.catalogoMercancia || []).findIndex(
    (r) => String(r.nombre || "").trim().toLowerCase() === limpio.toLowerCase()
  );

  const nuevoItem = {
    nombre: limpio,
    unidadesCompra: uCompra,
    unidadesVenta: uVenta,
    permiteDetallado: Boolean(permiteDetallado)
  };

  if (idx !== -1) {
    AppState.catalogoMercancia[idx] = nuevoItem;
  } else {
    AppState.catalogoMercancia.push(nuevoItem);
  }

  saveState();
  renderTodo();
}

window.abrirModalNuevoRubro = function abrirModalNuevoRubro() {
  const nombre = prompt("Nombre del nuevo rubro (ej: Queso de Mano):");
  if (!nombre || !nombre.trim()) return;

  const compraTxt = prompt(
    "Unidades de Compra separadas por coma (ej: Paño, Piezas, Caja):",
    String(nombre).trim().toLowerCase() === "queso duro" ? "Paño" : "Paño, Piezas"
  );
  if (compraTxt === null) return;

  const ventaTxt = prompt(
    "Unidades de Venta separadas por coma (ej: Paño, Piezas, kg detallados):",
    "Paño, Piezas, kg detallados"
  );
  if (ventaTxt === null) return;

  const fracResp = confirm("¿Permitir fraccionamiento / kg detallados?");

  const uCompra = compraTxt
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  const uVenta = ventaTxt
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

  registrarRubroEnCatalogo(nombre.trim(), uCompra, uVenta, fracResp);
};

window.editarRubroCatalogo = function editarRubroCatalogo(nombreActual) {
  const item = (AppState.catalogoMercancia || []).find(
    (r) => String(r.nombre || "").trim().toLowerCase() === String(nombreActual || "").trim().toLowerCase()
  );
  if (!item) return;

  const esQuesoDuro = String(item.nombre || "").trim().toLowerCase() === "queso duro";
  const uCompraActual = esQuesoDuro ? ["Paño"] : (item.unidadesCompra || ["Paño"]);
  const uVentaActual = item.unidadesVenta || ["Paño", "kg detallados"];

  const nuevoNombre = prompt("Nombre del rubro:", item.nombre);
  if (nuevoNombre === null) return;
  const nombreLimpio = nuevoNombre.trim() || item.nombre;

  const compraTxt = prompt(
    "Unidades de Compra separadas por coma:",
    esQuesoDuro ? "Paño" : uCompraActual.join(", ")
  );
  if (compraTxt === null) return;

  const ventaTxt = prompt(
    "Unidades de Venta separadas por coma:",
    uVentaActual.join(", ")
  );
  if (ventaTxt === null) return;

  const fracResp = confirm("¿Permitir fraccionamiento / kg detallados?");

  const uCompra = esQuesoDuro
    ? ["Paño"]
    : compraTxt.split(",").map((x) => x.trim()).filter(Boolean);
  const uVenta = ventaTxt.split(",").map((x) => x.trim()).filter(Boolean);

  if (nombreLimpio.toLowerCase() !== String(item.nombre || "").trim().toLowerCase()) {
    AppState.catalogoMercancia = AppState.catalogoMercancia.filter(
      (r) => String(r.nombre || "").trim().toLowerCase() !== String(item.nombre || "").trim().toLowerCase()
    );
  }

  registrarRubroEnCatalogo(
    nombreLimpio,
    uCompra.length ? uCompra : ["Paño"],
    uVenta.length ? uVenta : ["Paño", "kg detallados"],
    fracResp
  );
};

window.eliminarRubroCatalogo = function eliminarRubroCatalogo(nombreRubro) {
  const limpio = String(nombreRubro || "").trim();
  if (!limpio) return;
  if (!confirm(`¿Eliminar el rubro "${limpio}" del catálogo?`)) return;

  AppState.catalogoMercancia = (AppState.catalogoMercancia || []).filter(
    (r) => String(r.nombre || "").trim().toLowerCase() !== limpio.toLowerCase()
  );

  saveState();
  renderTodo();
};

function renderChecklistRubros(containerId, seleccionados = []) {
  const cont = document.getElementById(containerId);
  if (!cont) return;
  cont.innerHTML = "";
  const rubros = getNombresRubrosMercancia();

  rubros.forEach((rubro) => {
    const label = document.createElement("label");
    label.className = "check-pill";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = rubro;
    cb.checked = seleccionados.includes(rubro);

    const span = document.createElement("span");
    span.textContent = rubro;

    label.appendChild(cb);
    label.appendChild(span);
    cont.appendChild(label);
  });
}

window.renderMercancia = function renderMercancia() {
  eliminarBotonesMasProhibidos();
  renderChecklistRubros("prov-productos-checklist");
  renderChecklistRubros("cli-productos-checklist");

  const tbody = document.getElementById("mercancia-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.catalogoMercancia || []).forEach((item) => {
    const esQuesoDuro = String(item.nombre || "").trim().toLowerCase() === "queso duro";
    const uCompra = esQuesoDuro ? ["Paño"] : item.unidadesCompra || ["Paño"];
    const uVenta = item.unidadesVenta || ["Paño", "kg detallados"];
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${item.nombre}</strong></td>
      <td>${uCompra.join(", ")}</td>
      <td>${uVenta.join(", ")}</td>
      <td>${item.permiteDetallado ? "Sí" : "No"}</td>
      <td style="white-space:nowrap;">
        <button type="button" class="btn-secondary-outline btn-edit-rubro">Editar</button>
        <button type="button" class="btn-danger-outline btn-del-rubro">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-edit-rubro")?.addEventListener("click", () => {
      window.editarRubroCatalogo(item.nombre);
    });
    tr.querySelector(".btn-del-rubro")?.addEventListener("click", () => {
      window.eliminarRubroCatalogo(item.nombre);
    });
    tbody.appendChild(tr);
  });
};

window.renderProveedores = function renderProveedores() {
  const tbody = document.getElementById("proveedores-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.proveedores || []).forEach((p) => {
    const prods = Array.isArray(p.productos) && p.productos.length > 0 ? p.productos.join(", ") : "Todos";
    const tr = document.createElement("tr");
    tr.title = `Proveedor: ${p.nombreTienda} · Tel: ${p.telefono || "—"} · Rubros: ${prods}`;
    tr.innerHTML = `
      <td><strong>${p.nombreTienda}</strong></td>
      <td>${p.telefono || "—"}</td>
      <td>${prods}</td>
      <td style="white-space:nowrap;">
        <button type="button" class="btn-secondary-outline btn-det-prov">Detalles</button>
        <button type="button" class="btn-secondary-outline btn-ruta-prov">Ruta GPS</button>
        <button type="button" class="btn-danger-outline btn-del-prov">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-det-prov")?.addEventListener("click", () => {
      window.abrirDetalleActividad("proveedor", p.id);
    });
    tr.querySelector(".btn-ruta-prov")?.addEventListener("click", () => {
      window.trazarRutaDesdeMediador({
        titulo: `Proveedor: ${p.nombreTienda}`,
        lat: Number(p.lat),
        lng: Number(p.lng)
      });
    });
    tr.querySelector(".btn-del-prov")?.addEventListener("click", () => {
      if (!confirm(`¿Eliminar proveedor "${p.nombreTienda}"?`)) return;
      AppState.proveedores = AppState.proveedores.filter((x) => x.id !== p.id);
      saveState();
      renderTodo();
    });
    tbody.appendChild(tr);
  });
};

window.renderClientes = function renderClientes() {
  const tbody = document.getElementById("clientes-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.clientes || []).forEach((c) => {
    const prods = Array.isArray(c.productos) && c.productos.length > 0 ? c.productos.join(", ") : "Todos";
    const tr = document.createElement("tr");
    tr.title = `Comprador: ${c.nombreApellidos} · CI/RIF: ${c.cedula || "—"} · Tel: ${c.telefono || "—"}`;
    tr.innerHTML = `
      <td><strong>${c.nombreApellidos}</strong></td>
      <td>${c.cedula || "—"}</td>
      <td>${c.telefono || "—"}</td>
      <td>${prods}</td>
      <td style="white-space:nowrap;">
        <button type="button" class="btn-secondary-outline btn-det-cli">Detalles</button>
        <button type="button" class="btn-secondary-outline btn-ruta-cli">Ruta GPS</button>
        <button type="button" class="btn-danger-outline btn-del-cli">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-det-cli")?.addEventListener("click", () => {
      window.abrirDetalleActividad("cliente", c.id);
    });
    tr.querySelector(".btn-ruta-cli")?.addEventListener("click", () => {
      window.trazarRutaDesdeMediador({
        titulo: `Comprador: ${c.nombreApellidos}`,
        lat: Number(c.lat),
        lng: Number(c.lng)
      });
    });
    tr.querySelector(".btn-del-cli")?.addEventListener("click", () => {
      if (!confirm(`¿Eliminar cliente "${c.nombreApellidos}"?`)) return;
      AppState.clientes = AppState.clientes.filter((x) => x.id !== c.id);
      saveState();
      renderTodo();
    });
    tbody.appendChild(tr);
  });
};

function calcularCompraEnVivo() {
  const cantidad = Number(document.getElementById("cmp-cantidad")?.value || 0);
  const kgPorUnidad = Number(document.getElementById("cmp-kg-unidad")?.value || 0);
  const precioUnidad = Number(document.getElementById("cmp-precio-unidad")?.value || 0);

  const cantOk = Number.isFinite(cantidad) && cantidad > 0 ? cantidad : 0;
  const kgUnitOk = Number.isFinite(kgPorUnidad) && kgPorUnidad > 0 ? kgPorUnidad : 0;
  const precioOk = Number.isFinite(precioUnidad) && precioUnidad > 0 ? precioUnidad : 0;

  const pesoTotalKg = kgUnitOk > 0 ? cantOk * kgUnitOk : cantOk;
  const totalCompraUsd = pesoTotalKg * precioOk;

  const pesoEl = document.getElementById("cmp-peso-display");
  const totalEl = document.getElementById("cmp-total-display");

  if (pesoEl) pesoEl.textContent = `${fmtNum(pesoTotalKg, 2)} kg`;
  if (totalEl) totalEl.textContent = fmtUSD(totalCompraUsd);

  return { cantidad: cantOk, kgPorUnidad: kgUnitOk, pesoTotalKg, precioUnidad: precioOk, totalCompraUsd };
}

function refrescarSelectsCompraVenta() {
  const selProv = document.getElementById("cmp-proveedor");
  const selProd = document.getElementById("cmp-producto");
  const selUni = document.getElementById("cmp-unidad");
  const selCliVta = document.getElementById("vta-cliente");
  const selProdVta = document.getElementById("vta-producto");
  const selCliRec = document.getElementById("rec-cliente");

  const provs = AppState.proveedores || [];
  if (selProv) {
    const prev = selProv.value;
    selProv.innerHTML = provs.length
      ? provs.map((p) => `<option value="${p.id}">${p.nombreTienda}</option>`).join("")
      : `<option value="">Proveedor general</option>`;
    if (prev && Array.from(selProv.options).some((o) => o.value === prev)) selProv.value = prev;
  }

  if (selProd) {
    const prev = selProd.value;
    const rubros = getNombresRubrosMercancia();
    selProd.innerHTML = rubros.map((r) => `<option value="${r}">${r}</option>`).join("");
    if (prev && rubros.includes(prev)) {
      selProd.value = prev;
    } else if (rubros.includes("Queso Arepero")) {
      selProd.value = "Queso Arepero";
    }
  }

  if (selUni) {
    const prev = selUni.value;
    const prodActual = selProd?.value || "";
    const itemRubro = (AppState.catalogoMercancia || []).find(
      (r) => String(r.nombre || "").toLowerCase() === prodActual.toLowerCase()
    );
    const unidades =
      Array.isArray(itemRubro?.unidadesCompra) && itemRubro.unidadesCompra.length
        ? itemRubro.unidadesCompra
        : AppState.unidadesCompraCatalogo || ["Paño", "Piezas"];
    selUni.innerHTML = unidades.map((u) => `<option value="${u}">${u}</option>`).join("");
    if (prev && unidades.includes(prev)) {
      selUni.value = prev;
    } else if (unidades.includes("Piezas")) {
      selUni.value = "Piezas";
    }
  }

  const clientes = AppState.clientes || [];
  [selCliVta, selCliRec].forEach((sel) => {
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = clientes.length
      ? clientes.map((c) => `<option value="${c.id}">${c.nombreApellidos}</option>`).join("")
      : `<option value="">Cliente general</option>`;
    if (prev && Array.from(sel.options).some((o) => o.value === prev)) sel.value = prev;
  });

  if (selProdVta) {
    const prev = selProdVta.value;
    const disponibles = window.obtenerProductosDisponiblesParaCliente();
    selProdVta.innerHTML = disponibles.map((p) => `<option value="${p}">${p}</option>`).join("");
    if (prev && disponibles.includes(prev)) selProdVta.value = prev;
  }

  const provUno = document.getElementById("mapa-prov-uno");
  const provAlgunos = document.getElementById("mapa-prov-algunos");
  const cliUno = document.getElementById("mapa-cli-uno");
  const cliAlgunos = document.getElementById("mapa-cli-algunos");

  if (provUno) {
    const prev = provUno.value;
    provUno.innerHTML = provs.map((p) => `<option value="${p.id}">${p.nombreTienda}</option>`).join("");
    if (prev && Array.from(provUno.options).some((o) => o.value === prev)) provUno.value = prev;
  }
  if (provAlgunos) {
    const prevSel = Array.from(provAlgunos.selectedOptions || []).map((o) => o.value);
    provAlgunos.innerHTML = provs.map((p) => `<option value="${p.id}">${p.nombreTienda}</option>`).join("");
    Array.from(provAlgunos.options).forEach((o) => {
      o.selected = prevSel.includes(o.value);
    });
  }
  if (cliUno) {
    const prev = cliUno.value;
    cliUno.innerHTML = clientes.map((c) => `<option value="${c.id}">${c.nombreApellidos}</option>`).join("");
    if (prev && Array.from(cliUno.options).some((o) => o.value === prev)) cliUno.value = prev;
  }
  if (cliAlgunos) {
    const prevSel = Array.from(cliAlgunos.selectedOptions || []).map((o) => o.value);
    cliAlgunos.innerHTML = clientes.map((c) => `<option value="${c.id}">${c.nombreApellidos}</option>`).join("");
    Array.from(cliAlgunos.options).forEach((o) => {
      o.selected = prevSel.includes(o.value);
    });
  }
}

function capturarGeolocalizacionActual(timeoutMs = 6000) {
  return new Promise((resolve) => {
    const base = AppState.mediadorCoords || AppState.coords || { lat: 9.9115, lng: -67.3536 };
    const fallback = {
      lat: Number(base.lat) || 9.9115,
      lng: Number(base.lng) || -67.3536,
      zona: `${Number(base.lat || 9.9115).toFixed(4)}, ${Number(base.lng || -67.3536).toFixed(4)}`
    };

    if (!navigator.geolocation) {
      resolve(fallback);
      return;
    }

    let terminado = false;
    const timer = setTimeout(() => {
      if (!terminado) {
        terminado = true;
        resolve(fallback);
      }
    }, timeoutMs);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (terminado) return;
        terminado = true;
        clearTimeout(timer);
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        AppState.coords = { lat, lng };
        AppState.mediadorCoords = { lat, lng };
        saveState();
        resolve({
          lat,
          lng,
          zona: `${lat.toFixed(4)}, ${lng.toFixed(4)}`
        });
      },
      () => {
        if (terminado) return;
        terminado = true;
        clearTimeout(timer);
        resolve(fallback);
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 }
    );
  });
}

function calcularDistanciaKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

window.trazarRutaDesdeMediador = async function trazarRutaDesdeMediador(destino) {
  if (
    !destino ||
    typeof destino.lat !== "number" ||
    typeof destino.lng !== "number" ||
    Number.isNaN(destino.lat) ||
    Number.isNaN(destino.lng)
  ) {
    alert("Este registro no tiene coordenadas GPS válidas.");
    return;
  }

  const btnMapa = document.querySelector('.nav-btn[data-vista="vista-mapa"]');
  if (btnMapa && !document.getElementById("vista-mapa")?.classList.contains("active")) {
    btnMapa.click();
  }

  const med = await capturarGeolocalizacionActual();
  _destinoRutaActivo = {
    titulo: destino.titulo || "Destino",
    lat: Number(destino.lat),
    lng: Number(destino.lng)
  };

  const distKm = calcularDistanciaKm(med.lat, med.lng, _destinoRutaActivo.lat, _destinoRutaActivo.lng);
  const velocidadPromedioKmH = 38;
  const minutosEstimados = Math.max(1, Math.round((distKm / velocidadPromedioKmH) * 60));

  const coordsEl = document.getElementById("ruta-mediador-coords");
  const badgeEl = document.getElementById("ruta-estimacion-badge");
  const infoEl = document.getElementById("ruta-destino-info");

  if (coordsEl) coordsEl.textContent = `Ubicación mediador: ${med.lat.toFixed(5)}, ${med.lng.toFixed(5)}`;
  if (badgeEl) badgeEl.textContent = `Distancia: ${fmtNum(distKm, 2)} km · Tiempo: ~${minutosEstimados} min`;
  if (infoEl) {
    infoEl.textContent = `Destino: ${_destinoRutaActivo.titulo} (${_destinoRutaActivo.lat.toFixed(5)}, ${_destinoRutaActivo.lng.toFixed(5)}) — Estimado por carretera a ~${velocidadPromedioKmH} km/h.`;
  }

  actualizarMapaYSubvistas();
};

window.abrirDetalleActividad = function abrirDetalleActividad(tipo, id) {
  const modal = document.getElementById("modal-detalle-actividad");
  const tituloEl = document.getElementById("modal-detalle-titulo");
  const subEl = document.getElementById("modal-detalle-subtitulo");
  const cuerpoEl = document.getElementById("modal-detalle-cuerpo");
  const btnRuta = document.getElementById("btn-modal-trazar-ruta");
  if (!modal || !cuerpoEl) return;

  let html = "";
  let destinoRuta = null;

  if (tipo === "compra") {
    const c = (AppState.compras || []).find((x) => x.id === id);
    if (!c) return;
    if (tituloEl) tituloEl.textContent = `Compra · ${c.id}`;
    if (subEl) subEl.textContent = `${c.time || c.fecha || "—"}`;
    destinoRuta = { titulo: `Compra ${c.id} (${c.proveedorNombre})`, lat: Number(c.lat), lng: Number(c.lng) };
    html = `
      <p><strong>Proveedor:</strong> ${c.proveedorNombre || "Proveedor"}</p>
      <p><strong>Producto:</strong> ${c.producto || "—"} (${c.unidad || "Piezas"})</p>
      <p><strong>Cantidad / Peso:</strong> ${fmtNum(c.cantidad, 0)} und · <strong>${fmtNum(c.kgTotales, 2)} kg</strong></p>
      <p><strong>Precio / Total:</strong> ${fmtUSD(c.precioCompraUsd)} / <strong>${fmtUSD(c.totalUsd)}</strong></p>
      <p><strong>GeoUbicación:</strong> ${c.ubicacion || `${c.lat}, ${c.lng}`}</p>
      ${c.fotoDataUrl ? `<p><img src="${c.fotoDataUrl}" alt="Foto compra" style="max-width:100%;max-height:220px;border-radius:8px;border:1px solid #e5e7eb;" /></p>` : ""}
    `;
  } else if (tipo === "venta") {
    const v = (AppState.ventas || []).find((x) => x.id === id);
    if (!v) return;
    if (tituloEl) tituloEl.textContent = `Venta · ${v.id}`;
    if (subEl) subEl.textContent = `${v.time || v.fecha || "—"}`;
    destinoRuta = { titulo: `Venta ${v.id} (${v.clienteNombre})`, lat: Number(v.lat), lng: Number(v.lng) };
    html = `
      <p><strong>Comprador / Cliente:</strong> ${v.clienteNombre || "Cliente"}</p>
      <p><strong>Producto:</strong> ${v.producto || "—"} (${v.unidad || "kg"})</p>
      <p><strong>Cantidad / Kg:</strong> ${fmtNum(v.kilos, 2)}</p>
      <p><strong>Total / Resta:</strong> <strong>${fmtUSD(v.totalVentaNetoUsd)}</strong> / ${fmtUSD(v.restaUsd)}</p>
      <p><strong>GeoUbicación:</strong> ${v.ubicacion || (v.lat && v.lng ? `${v.lat}, ${v.lng}` : "—")}</p>
    `;
  } else if (tipo === "proveedor") {
    const p = (AppState.proveedores || []).find((x) => x.id === id);
    if (!p) return;
    if (tituloEl) tituloEl.textContent = `Proveedor · ${p.nombreTienda}`;
    if (subEl) subEl.textContent = `ID: ${p.id}`;
    destinoRuta = { titulo: `Proveedor: ${p.nombreTienda}`, lat: Number(p.lat), lng: Number(p.lng) };
    html = `
      <p><strong>Nombre:</strong> ${p.nombreTienda}</p>
      <p><strong>Teléfono:</strong> ${p.telefono || "—"}</p>
      <p><strong>Rubros:</strong> ${(p.productos || []).join(", ") || "Todos"}</p>
      <p><strong>Coordenadas:</strong> ${p.lat ?? "—"}, ${p.lng ?? "—"}</p>
    `;
  } else if (tipo === "cliente") {
    const c = (AppState.clientes || []).find((x) => x.id === id);
    if (!c) return;
    if (tituloEl) tituloEl.textContent = `Comprador · ${c.nombreApellidos}`;
    if (subEl) subEl.textContent = `ID: ${c.id}`;
    destinoRuta = { titulo: `Comprador: ${c.nombreApellidos}`, lat: Number(c.lat), lng: Number(c.lng) };
    html = `
      <p><strong>Nombre:</strong> ${c.nombreApellidos}</p>
      <p><strong>Cédula / RIF:</strong> ${c.cedula || "—"}</p>
      <p><strong>Teléfono:</strong> ${c.telefono || "—"}</p>
      <p><strong>Coordenadas:</strong> ${c.lat ?? "—"}, ${c.lng ?? "—"}</p>
    `;
  }

  cuerpoEl.innerHTML = html;
  if (btnRuta) {
    btnRuta.onclick = () => {
      modal.classList.remove("open");
      if (destinoRuta) {
        window.trazarRutaDesdeMediador(destinoRuta);
      }
    };
  }
  modal.classList.add("open");
};

async function enviarOperacionAlBackend(payload) {
  if (!CONFIG.API_URL || !navigator.onLine) {
    encolarOperacionOffline(payload);
    return { queued: true };
  }

  try {
    const resp = await fetch(CONFIG.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        ...payload,
        id_usuario: CONFIG.MEDIDOR_ID,
        pin: CONFIG.MEDIDOR_PIN
      })
    });
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    return { ok: true };
  } catch (_) {
    encolarOperacionOffline(payload);
    return { queued: true };
  }
}

async function procesarColaPendiente() {
  actualizarBadgesRed();
  if (!navigator.onLine || !CONFIG.API_URL) return;

  const cola = leerColaPendiente();
  if (!cola.length) return;

  const restantes = [];
  for (const op of cola) {
    try {
      const resp = await fetch(CONFIG.API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          ...op,
          id_usuario: CONFIG.MEDIDOR_ID,
          pin: CONFIG.MEDIDOR_PIN
        })
      });
      if (!resp.ok) restantes.push(op);
    } catch (_) {
      restantes.push(op);
    }
  }

  guardarColaPendiente(restantes);
  if (restantes.length === 0) {
    sincronizarDesdeSheets();
  }
}

window.enfocarCompraEnMapa = function enfocarCompraEnMapa(idCompra) {
  _actividadEnfocadaId = String(idCompra || "").trim();
  const btnMapa = document.querySelector('.nav-btn[data-vista="vista-mapa"]');
  if (btnMapa && !document.getElementById("vista-mapa")?.classList.contains("active")) {
    btnMapa.click();
  }
  actualizarMapaYSubvistas();
};

window.renderCompras = function renderCompras() {
  const tbody = document.getElementById("compras-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.compras || []).forEach((c) => {
    const tr = document.createElement("tr");
    const ubiTxt = c.ubicacion || (c.lat && c.lng ? `${Number(c.lat).toFixed(4)}, ${Number(c.lng).toFixed(4)}` : "—");
    tr.title = `Compra ${c.id} · Proveedor: ${c.proveedorNombre} · ${c.producto} · ${fmtUSD(c.totalUsd)}`;
    const fotoHtml = c.fotoDataUrl
      ? `<div style="margin-top:4px;"><img src="${c.fotoDataUrl}" alt="Foto compra" style="width:44px;height:44px;object-fit:cover;border-radius:6px;border:1px solid #e5e7eb;" /></div>`
      : "";

    tr.innerHTML = `
      <td>
        <div><strong>${c.time || c.fecha || "—"}</strong></div>
        <div class="muted">${ubiTxt}</div>
        ${fotoHtml}
      </td>
      <td><strong>${c.proveedorNombre || "Proveedor"}</strong></td>
      <td>
        <div><strong>${c.producto || "Producto"}</strong></div>
        <div class="muted">${c.id}</div>
      </td>
      <td>${c.unidad || "Piezas"} · ${fmtNum(c.cantidad, 0)} und · <strong>${fmtNum(c.kgTotales, 2)} kg</strong></td>
      <td>${fmtUSD(c.precioCompraUsd)} / <strong>${fmtUSD(c.totalUsd)}</strong></td>
      <td style="white-space:nowrap;">
        <button type="button" class="btn-secondary-outline btn-det-cmp">Detalles</button>
        <button type="button" class="btn-secondary-outline btn-ver-mapa">Ver en mapa</button>
        <button type="button" class="btn-danger-outline btn-del-cmp">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-det-cmp")?.addEventListener("click", () => {
      window.abrirDetalleActividad("compra", c.id);
    });
    tr.querySelector(".btn-ver-mapa")?.addEventListener("click", () => {
      window.enfocarCompraEnMapa(c.id);
    });
    tr.querySelector(".btn-del-cmp")?.addEventListener("click", () => {
      if (!confirm(`¿Eliminar compra ${c.id}?`)) return;
      AppState.compras = AppState.compras.filter((x) => x.id !== c.id);
      if (_actividadEnfocadaId === c.id) _actividadEnfocadaId = "";
      saveState();
      renderTodo();
    });
    tbody.appendChild(tr);
  });
};

window.renderDeposito = function renderDeposito() {
  const tbody = document.getElementById("deposito-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  const rubros = new Set([
    ...getNombresRubrosMercancia(),
    ...(AppState.compras || []).map((c) => c.producto),
    ...(AppState.ventas || []).map((v) => v.producto)
  ]);

  rubros.forEach((rubro) => {
    if (!rubro) return;
    const compradoKg = (AppState.compras || [])
      .filter((c) => c.producto === rubro)
      .reduce((acc, c) => acc + (Number(c.kgTotales) || 0), 0);
    const vendidoKg = (AppState.ventas || [])
      .filter((v) => v.producto === rubro)
      .reduce((acc, v) => acc + (Number(v.kilos) || 0), 0);
    const mermaKg = (AppState.mermas || [])
      .filter((m) => m.producto === rubro)
      .reduce((acc, m) => acc + (Number(m.kilos) || 0), 0);
    const disponibleKg = compradoKg - vendidoKg - mermaKg;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${rubro}</strong></td>
      <td>${fmtNum(compradoKg, 2)} kg</td>
      <td>${fmtNum(vendidoKg, 2)} kg</td>
      <td>${fmtNum(mermaKg, 2)} kg</td>
      <td><strong>${fmtNum(disponibleKg, 2)} kg</strong></td>
    `;
    tbody.appendChild(tr);
  });
};

window.renderVentas = function renderVentas() {
  const tbody = document.getElementById("ventas-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.ventas || []).forEach((v) => {
    const tr = document.createElement("tr");
    const ubiTxt = v.ubicacion || (v.lat && v.lng ? `${Number(v.lat).toFixed(4)}, ${Number(v.lng).toFixed(4)}` : "—");
    tr.title = `Venta ${v.id} · Comprador: ${v.clienteNombre} · ${v.producto} · ${fmtUSD(v.totalVentaNetoUsd)}`;
    tr.innerHTML = `
      <td>
        <div><strong>${v.time || v.fecha || "—"}</strong></div>
        <div class="muted">${ubiTxt}</div>
      </td>
      <td><strong>${v.clienteNombre || "Cliente"}</strong></td>
      <td>
        <div><strong>${v.producto || "Producto"}</strong></div>
        <div class="muted">${v.id}</div>
      </td>
      <td>${fmtNum(v.kilos, 2)} ${v.unidad || "kg"}</td>
      <td><strong>${fmtUSD(v.totalVentaNetoUsd)}</strong></td>
      <td>${fmtUSD(v.restaUsd)}</td>
      <td style="white-space:nowrap;">
        <button type="button" class="btn-secondary-outline btn-det-vta">Detalles</button>
        <button type="button" class="btn-secondary-outline btn-ver-mapa-vta">Ver en mapa</button>
        <button type="button" class="btn-danger-outline btn-del-vta">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-det-vta")?.addEventListener("click", () => {
      window.abrirDetalleActividad("venta", v.id);
    });
    tr.querySelector(".btn-ver-mapa-vta")?.addEventListener("click", () => {
      window.enfocarCompraEnMapa(v.id);
    });
    tr.querySelector(".btn-del-vta")?.addEventListener("click", () => {
      if (!confirm(`¿Eliminar venta ${v.id}?`)) return;
      AppState.ventas = AppState.ventas.filter((x) => x.id !== v.id);
      if (_actividadEnfocadaId === v.id) _actividadEnfocadaId = "";
      saveState();
      renderTodo();
    });
    tbody.appendChild(tr);
  });
};

window.renderBalanceYGastos = function renderBalanceYGastos() {
  const totalCompras = (AppState.compras || []).reduce((acc, c) => acc + (Number(c.totalUsd) || 0), 0);
  const totalVentas = (AppState.ventas || []).reduce((acc, v) => acc + (Number(v.totalVentaNetoUsd) || 0), 0);
  const totalGastos = (AppState.gastos || []).reduce((acc, g) => acc + (Number(g.monto) || 0), 0);

  const elC = document.getElementById("bal-compras");
  const elV = document.getElementById("bal-ventas");
  const elG = document.getElementById("bal-gastos");
  if (elC) elC.textContent = fmtUSD(totalCompras);
  if (elV) elV.textContent = fmtUSD(totalVentas);
  if (elG) elG.textContent = fmtUSD(totalGastos);

  const tbody = document.getElementById("gastos-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";
  (AppState.gastos || []).forEach((g) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${g.fecha || "—"}</td>
      <td>${g.concepto || "Gasto"}</td>
      <td><strong>${fmtUSD(g.monto)}</strong></td>
    `;
    tbody.appendChild(tr);
  });
};

window.renderReclamos = function renderReclamos() {
  const tbody = document.getElementById("reclamos-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.reclamos || []).forEach((r) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${r.fecha || "—"}</td>
      <td><strong>${r.clienteNombre || "—"}</strong></td>
      <td>${r.motivo || "—"}</td>
      <td><strong>${fmtUSD(r.monto || 0)}</strong></td>
      <td><span class="semaforo semaforo-amarillo">${r.estado || "Abierto"}</span></td>
    `;
    tbody.appendChild(tr);
  });
};

window.renderVehiculos = function renderVehiculos() {
  const tbody = document.getElementById("vehiculos-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.vehiculos || []).forEach((v) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${v.placa || "—"}</strong></td>
      <td>${v.modelo || "—"}</td>
      <td>${v.poliza || "—"}</td>
      <td>${v.vencimiento || "—"}</td>
      <td><span class="semaforo semaforo-verde">${v.estado || "Activo"}</span></td>
    `;
    tbody.appendChild(tr);
  });
};

window.renderChat = function renderChat() {
  const box = document.getElementById("chat-messages");
  if (!box) return;
  box.innerHTML = "";

  (AppState.mensajes || []).forEach((m) => {
    const div = document.createElement("div");
    div.className = `msg-bubble ${m.propio ? "own" : ""}`;
    div.innerHTML = `
      <div><strong>${m.autor || "Usuario"}</strong> <small style="color:var(--ink-secondary);">(${m.hora || ""})</small></div>
      <div style="margin-top:4px;">${m.texto || ""}</div>
    `;
    box.appendChild(div);
  });
  box.scrollTop = box.scrollHeight;
};

function sincronizarVisibilidadSubfiltrosMapa() {
  const modoProv = document.getElementById("mapa-modo-prov")?.value || "todos";
  const modoCli = document.getElementById("mapa-modo-cli")?.value || "todos";

  const wProvUno = document.getElementById("mapa-wrap-prov-uno");
  const wProvAlg = document.getElementById("mapa-wrap-prov-algunos");
  const wCliUno = document.getElementById("mapa-wrap-cli-uno");
  const wCliAlg = document.getElementById("mapa-wrap-cli-algunos");

  if (wProvUno) wProvUno.style.display = modoProv === "uno" ? "" : "none";
  if (wProvAlg) wProvAlg.style.display = modoProv === "algunos" ? "" : "none";
  if (wCliUno) wCliUno.style.display = modoCli === "uno" ? "" : "none";
  if (wCliAlg) wCliAlg.style.display = modoCli === "algunos" ? "" : "none";
}

function dentroDeRangoFecha(fechaStr, desdeStr, hastaStr) {
  const f = String(fechaStr || "").slice(0, 10);
  if (desdeStr && (!f || f < desdeStr)) return false;
  if (hastaStr && (!f || f > hastaStr)) return false;
  return true;
}

function cumpleFiltroEntidad(modo, idEntidad, nombreEntidad, selUnoId, selAlgunosIds) {
  if (modo === "ninguno") return false;
  if (modo === "todos") return true;
  if (modo === "uno") {
    return (idEntidad && idEntidad === selUnoId) || (nombreEntidad && nombreEntidad === selUnoId);
  }
  if (modo === "algunos") {
    return selAlgunosIds.includes(idEntidad) || selAlgunosIds.includes(nombreEntidad);
  }
  return true;
}

window.actualizarMapaYSubvistas = function actualizarMapaYSubvistas() {
  sincronizarVisibilidadSubfiltrosMapa();

  const mapEl = document.getElementById("map");
  if (!mapEl || typeof L === "undefined") return;

  if (!window._mapaOperativo) {
    const centro = [
      Number(AppState.coords?.lat) || 9.9115,
      Number(AppState.coords?.lng) || -67.3536
    ];
    window._mapaOperativo = L.map("map").setView(centro, 8);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap"
    }).addTo(window._mapaOperativo);
    window._mapaMarkersLayer = L.layerGroup().addTo(window._mapaOperativo);
    window._mapaRouteLayer = L.layerGroup().addTo(window._mapaOperativo);
  }

  setTimeout(() => {
    window._mapaOperativo?.invalidateSize();
  }, 80);

  window._mapaMarkersLayer.clearLayers();
  window._mapaRouteLayer.clearLayers();

  const capa = document.getElementById("mapa-filtro-tipo")?.value || "todos";
  const desde = document.getElementById("mapa-fecha-desde")?.value || "";
  const hasta = document.getElementById("mapa-fecha-hasta")?.value || "";

  const modoProv = document.getElementById("mapa-modo-prov")?.value || "todos";
  const provUnoVal = document.getElementById("mapa-prov-uno")?.value || "";
  const provAlgVals = Array.from(document.getElementById("mapa-prov-algunos")?.selectedOptions || []).map((o) => o.value);

  const modoCli = document.getElementById("mapa-modo-cli")?.value || "todos";
  const cliUnoVal = document.getElementById("mapa-cli-uno")?.value || "";
  const cliAlgVals = Array.from(document.getElementById("mapa-cli-algunos")?.selectedOptions || []).map((o) => o.value);

  const puntos = [];
  let puntoEnfocado = null;

  if (capa === "todos" || capa === "proveedores") {
    (AppState.proveedores || []).forEach((p) => {
      if (!cumpleFiltroEntidad(modoProv, p.id, p.nombreTienda, provUnoVal, provAlgVals)) return;
      if (typeof p.lat === "number" && typeof p.lng === "number" && !Number.isNaN(p.lat) && !Number.isNaN(p.lng)) {
        const marker = L.marker([p.lat, p.lng], { title: `Proveedor: ${p.nombreTienda}` }).bindPopup(
          `<strong>Proveedor:</strong> ${p.nombreTienda}<br>Tel: ${p.telefono || "—"}`
        );
        marker.on("click", () => window.abrirDetalleActividad("proveedor", p.id));
        marker.addTo(window._mapaMarkersLayer);
        puntos.push([p.lat, p.lng]);
      }
    });
  }

  if (capa === "todos" || capa === "compradores") {
    (AppState.clientes || []).forEach((c) => {
      if (!cumpleFiltroEntidad(modoCli, c.id, c.nombreApellidos, cliUnoVal, cliAlgVals)) return;
      if (typeof c.lat === "number" && typeof c.lng === "number" && !Number.isNaN(c.lat) && !Number.isNaN(c.lng)) {
        const marker = L.marker([c.lat, c.lng], { title: `Comprador: ${c.nombreApellidos}` }).bindPopup(
          `<strong>Comprador:</strong> ${c.nombreApellidos}<br>CI/RIF: ${c.cedula || "—"}`
        );
        marker.on("click", () => window.abrirDetalleActividad("cliente", c.id));
        marker.addTo(window._mapaMarkersLayer);
        puntos.push([c.lat, c.lng]);
      }
    });
  }

  const comprasFiltradas = (AppState.compras || []).filter((cmp) => {
    const fechaOk = dentroDeRangoFecha(cmp.fecha, desde, hasta);
    const provOk = cumpleFiltroEntidad(modoProv, cmp.proveedorId, cmp.proveedorNombre, provUnoVal, provAlgVals);
    return fechaOk && provOk;
  });

  const ventasFiltradas = (AppState.ventas || []).filter((vta) => {
    const fechaOk = dentroDeRangoFecha(vta.fecha, desde, hasta);
    const cliOk = cumpleFiltroEntidad(modoCli, vta.clienteId, vta.clienteNombre, cliUnoVal, cliAlgVals);
    return fechaOk && cliOk;
  });

  if (capa === "todos" || capa === "compras") {
    comprasFiltradas.forEach((cmp) => {
      if (typeof cmp.lat === "number" && typeof cmp.lng === "number" && !Number.isNaN(cmp.lat) && !Number.isNaN(cmp.lng)) {
        const marker = L.marker([cmp.lat, cmp.lng], {
          title: `Compra ${cmp.id} · Proveedor: ${cmp.proveedorNombre} · ${fmtUSD(cmp.totalUsd)}`
        }).bindPopup(
          `<strong>ID:</strong> ${cmp.id}<br><strong>Compra:</strong> ${cmp.producto} (${fmtNum(cmp.kgTotales, 2)} kg)<br>Proveedor: ${cmp.proveedorNombre}<br>Total: ${fmtUSD(cmp.totalUsd)}`
        );
        marker.on("click", () => window.abrirDetalleActividad("compra", cmp.id));
        marker.addTo(window._mapaMarkersLayer);
        puntos.push([cmp.lat, cmp.lng]);
        if (_actividadEnfocadaId && cmp.id === _actividadEnfocadaId) {
          puntoEnfocado = [cmp.lat, cmp.lng];
          marker.openPopup();
        }
      }
    });
  }

  if (capa === "todos" || capa === "ventas") {
    ventasFiltradas.forEach((vta) => {
      if (typeof vta.lat === "number" && typeof vta.lng === "number" && !Number.isNaN(vta.lat) && !Number.isNaN(vta.lng)) {
        const marker = L.marker([vta.lat, vta.lng], {
          title: `Venta ${vta.id} · Comprador: ${vta.clienteNombre} · ${fmtUSD(vta.totalVentaNetoUsd)}`
        }).bindPopup(
          `<strong>ID:</strong> ${vta.id}<br><strong>Venta:</strong> ${vta.producto} (${fmtNum(vta.kilos, 2)} ${vta.unidad || "kg"})<br>Comprador: ${vta.clienteNombre}<br>Total: ${fmtUSD(vta.totalVentaNetoUsd)}`
        );
        marker.on("click", () => window.abrirDetalleActividad("venta", vta.id));
        marker.addTo(window._mapaMarkersLayer);
        puntos.push([vta.lat, vta.lng]);
        if (_actividadEnfocadaId && vta.id === _actividadEnfocadaId) {
          puntoEnfocado = [vta.lat, vta.lng];
          marker.openPopup();
        }
      }
    });
  }

  const med = AppState.mediadorCoords;
  if (med && typeof med.lat === "number" && typeof med.lng === "number" && !Number.isNaN(med.lat) && !Number.isNaN(med.lng)) {
    L.circleMarker([med.lat, med.lng], { radius: 8, color: "#111827", fillColor: "#eab308", fillOpacity: 1 })
      .bindPopup("<strong>Mediador (GPS Satelital)</strong>")
      .addTo(window._mapaRouteLayer);
    if (_destinoRutaActivo) {
      L.polyline(
        [
          [med.lat, med.lng],
          [_destinoRutaActivo.lat, _destinoRutaActivo.lng]
        ],
        { color: "#ca8a04", weight: 4, dashArray: "6, 6" }
      ).addTo(window._mapaRouteLayer);
      puntos.push([med.lat, med.lng], [_destinoRutaActivo.lat, _destinoRutaActivo.lng]);
    }
  }

  const tbodyMapa = document.getElementById("mapa-compras-tbody");
  if (tbodyMapa) {
    tbodyMapa.innerHTML = "";
    const filas = [
      ...comprasFiltradas.map((c) => ({
        tipo: "compra",
        id: c.id,
        etiquetaTipo: `Compra · ${c.time || c.fecha || "—"}`,
        contraparte: c.proveedorNombre || "Proveedor",
        rubroKg: `${c.producto || "—"} · ${fmtNum(c.kgTotales, 2)} kg`,
        total: c.totalUsd,
        lat: c.lat,
        lng: c.lng
      })),
      ...ventasFiltradas.map((v) => ({
        tipo: "venta",
        id: v.id,
        etiquetaTipo: `Venta · ${v.time || v.fecha || "—"}`,
        contraparte: v.clienteNombre || "Cliente",
        rubroKg: `${v.producto || "—"} · ${fmtNum(v.kilos, 2)} ${v.unidad || "kg"}`,
        total: v.totalVentaNetoUsd,
        lat: v.lat,
        lng: v.lng
      }))
    ];

    filas.forEach((f) => {
      const tr = document.createElement("tr");
      tr.title = `${f.id} · ${f.contraparte} · ${f.rubroKg} · ${fmtUSD(f.total)}`;
      tr.innerHTML = `
        <td><strong>${f.id}</strong></td>
        <td>${f.etiquetaTipo}</td>
        <td>${f.contraparte}</td>
        <td>${f.rubroKg}</td>
        <td><strong>${fmtUSD(f.total)}</strong></td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn-secondary-outline btn-ubicar-id">Ubicar ID</button>
          <button type="button" class="btn-secondary-outline btn-ruta-fila">Ruta GPS</button>
          <button type="button" class="btn-secondary-outline btn-det-fila">Detalles</button>
        </td>
      `;
      tr.querySelector(".btn-ubicar-id")?.addEventListener("click", () => {
        window.enfocarCompraEnMapa(f.id);
      });
      tr.querySelector(".btn-ruta-fila")?.addEventListener("click", () => {
        window.trazarRutaDesdeMediador({
          titulo: `${f.id} (${f.contraparte})`,
          lat: Number(f.lat),
          lng: Number(f.lng)
        });
      });
      tr.querySelector(".btn-det-fila")?.addEventListener("click", () => {
        window.abrirDetalleActividad(f.tipo, f.id);
      });
      tbodyMapa.appendChild(tr);
    });
  }

  if (puntoEnfocado) {
    window._mapaOperativo.setView(puntoEnfocado, 14);
  } else if (puntos.length > 0) {
    window._mapaOperativo.fitBounds(puntos, { padding: [30, 30], maxZoom: 12 });
  }
};

window.renderTodo = function renderTodo() {
  asegurarCatalogosBase();
  refrescarSelectsCompraVenta();
  renderMercancia();
  renderProveedores();
  renderClientes();
  renderCompras();
  renderDeposito();
  renderVentas();
  renderBalanceYGastos();
  renderReclamos();
  renderVehiculos();
  renderChat();
  calcularCompraEnVivo();
  actualizarBadgesRed();
  guardarRespaldoSeguro();
  if (document.getElementById("vista-mapa")?.classList.contains("active")) {
    actualizarMapaYSubvistas();
  }
};

function initNavegacion() {
  const botones = document.querySelectorAll(".nav-btn[data-vista]");
  botones.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-vista");
      document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      document.querySelectorAll(".vista").forEach((v) => v.classList.remove("active"));
      const vistaEl = document.getElementById(targetId);
      if (vistaEl) vistaEl.classList.add("active");

      const tituloEl = document.getElementById("topbar-titulo-vista");
      if (tituloEl) tituloEl.textContent = btn.textContent.trim();

      if (targetId === "vista-mapa") {
        actualizarMapaYSubvistas();
      }
    });
  });

  document.getElementById("btn-menu-toggle")?.addEventListener("click", () => {
    const sb = document.getElementById("sidebar-nav");
    if (!sb) return;
    sb.style.display = sb.style.display === "none" ? "" : "none";
  });

  document.getElementById("btn-cerrar-detalle")?.addEventListener("click", () => {
    document.getElementById("modal-detalle-actividad")?.classList.remove("open");
  });

  document.getElementById("btn-gps-mediador")?.addEventListener("click", async () => {
    const med = await capturarGeolocalizacionActual();
    const coordsEl = document.getElementById("ruta-mediador-coords");
    if (coordsEl) coordsEl.textContent = `Ubicación mediador: ${med.lat.toFixed(5)}, ${med.lng.toFixed(5)}`;
    actualizarMapaYSubvistas();
  });

  [
    "mapa-filtro-tipo",
    "mapa-modo-prov",
    "mapa-modo-cli",
    "mapa-prov-uno",
    "mapa-cli-uno"
  ].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", () => {
      _actividadEnfocadaId = "";
      actualizarMapaYSubvistas();
    });
  });

  document.getElementById("btn-mapa-aplicar")?.addEventListener("click", () => {
    _actividadEnfocadaId = "";
    actualizarMapaYSubvistas();
  });

  document.getElementById("btn-mapa-limpiar")?.addEventListener("click", () => {
    _actividadEnfocadaId = "";
    _destinoRutaActivo = null;
    const d = document.getElementById("mapa-fecha-desde");
    const h = document.getElementById("mapa-fecha-hasta");
    const mp = document.getElementById("mapa-modo-prov");
    const mc = document.getElementById("mapa-modo-cli");
    if (d) d.value = "";
    if (h) h.value = "";
    if (mp) mp.value = "todos";
    if (mc) mc.value = "todos";
    actualizarMapaYSubvistas();
  });
}

function initFormulariosSecundarios() {
  eliminarBotonesMasProhibidos();

  ["cmp-cantidad", "cmp-kg-unidad", "cmp-precio-unidad"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", calcularCompraEnVivo);
  });

  document.getElementById("cmp-producto")?.addEventListener("change", () => {
    refrescarSelectsCompraVenta();
    calcularCompraEnVivo();
  });

  document.getElementById("cmp-foto")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    const prev = document.getElementById("cmp-foto-preview");
    if (!file) {
      _fotoCompraDataUrl = "";
      if (prev) {
        prev.src = "";
        prev.style.display = "none";
      }
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      _fotoCompraDataUrl = String(reader.result || "");
      if (prev) {
        prev.src = _fotoCompraDataUrl;
        prev.style.display = "block";
      }
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("form-compra")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const calc = calcularCompraEnVivo();
    const selProv = document.getElementById("cmp-proveedor");
    const proveedorId = selProv?.value || "";
    const proveedorObj = (AppState.proveedores || []).find((p) => p.id === proveedorId);
    const proveedorNombre =
      proveedorObj?.nombreTienda || selProv?.selectedOptions?.[0]?.textContent || "Proveedor general";

    const producto = document.getElementById("cmp-producto")?.value || "Queso Arepero";
    const unidad = document.getElementById("cmp-unidad")?.value || "Piezas";
    const timeStr = ahoraTexto();

    const inputTime = document.getElementById("cmp-time");
    const inputUbi = document.getElementById("cmp-ubicacion");
    if (inputTime) inputTime.value = timeStr;
    if (inputUbi) inputUbi.value = "Obteniendo ubicación...";

    const geo = await capturarGeolocalizacionActual();
    if (inputUbi) inputUbi.value = `${geo.zona} (${geo.lat}, ${geo.lng})`;

    const nuevaCompra = {
      id: uid("cmp"),
      tipo: "compra",
      time: timeStr,
      fecha: hoyISO(),
      proveedorId,
      proveedorNombre,
      producto,
      unidad,
      cantidad: calc.cantidad,
      kgPorPano: calc.kgPorUnidad,
      kgTotales: calc.pesoTotalKg,
      precioCompraUsd: calc.precioUnidad,
      totalUsd: calc.totalCompraUsd,
      ubicacion: geo.zona,
      lat: geo.lat,
      lng: geo.lng,
      fotoDataUrl: _fotoCompraDataUrl || ""
    };

    AppState.compras.unshift(nuevaCompra);
    saveState();
    renderTodo();

    await enviarOperacionAlBackend({
      action: "guardarCompra",
      compra: nuevaCompra
    });

    _fotoCompraDataUrl = "";
    const fotoInput = document.getElementById("cmp-foto");
    const fotoPrev = document.getElementById("cmp-foto-preview");
    if (fotoInput) fotoInput.value = "";
    if (fotoPrev) {
      fotoPrev.src = "";
      fotoPrev.style.display = "none";
    }
  });

  document.getElementById("form-venta")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const selCli = document.getElementById("vta-cliente");
    const clienteId = selCli?.value || "";
    const clienteObj = (AppState.clientes || []).find((c) => c.id === clienteId);
    const clienteNombre =
      clienteObj?.nombreApellidos || selCli?.selectedOptions?.[0]?.textContent || "Cliente general";

    const producto = document.getElementById("vta-producto")?.value || "Queso Arepero";
    const unidad = document.getElementById("vta-unidad")?.value || "kg detallados";
    const kilos = Number(document.getElementById("vta-kilos")?.value || 0);
    const precio = Number(document.getElementById("vta-precio")?.value || 0);
    const abono = Number(document.getElementById("vta-abono")?.value || 0);

    const totalNeto = (Number.isFinite(kilos) ? kilos : 0) * (Number.isFinite(precio) ? precio : 0);
    const abonoOk = Number.isFinite(abono) && abono > 0 ? abono : 0;
    const resta = Math.max(0, totalNeto - abonoOk);
    const timeStr = ahoraTexto();

    const inputTimeVta = document.getElementById("vta-time");
    const inputUbiVta = document.getElementById("vta-ubicacion");
    if (inputTimeVta) inputTimeVta.value = timeStr;
    if (inputUbiVta) inputUbiVta.value = "Obteniendo ubicación...";

    const geo = await capturarGeolocalizacionActual();
    if (inputUbiVta) inputUbiVta.value = `${geo.zona} (${geo.lat}, ${geo.lng})`;

    const nuevaVenta = {
      id: uid("vta"),
      tipo: "venta",
      time: timeStr,
      fecha: hoyISO(),
      clienteId,
      clienteNombre,
      producto,
      unidad,
      kilos,
      precioVentaUsd: precio,
      totalVentaNetoUsd: totalNeto,
      abonoInicialUsd: abonoOk,
      restaUsd: resta,
      ubicacion: geo.zona,
      lat: geo.lat,
      lng: geo.lng
    };

    AppState.ventas.unshift(nuevaVenta);
    e.target.reset();
    saveState();
    renderTodo();

    await enviarOperacionAlBackend({
      action: "guardarVenta",
      venta: nuevaVenta
    });
  });

  document.getElementById("form-gasto")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const concepto = (document.getElementById("gst-concepto")?.value || "").trim();
    const monto = Number(document.getElementById("gst-monto")?.value || 0);
    if (!concepto) return;

    const nuevoGasto = {
      id: uid("gst"),
      fecha: hoyISO(),
      concepto,
      monto: Number.isFinite(monto) && monto > 0 ? monto : 0
    };
    AppState.gastos.unshift(nuevoGasto);
    e.target.reset();
    saveState();
    renderTodo();

    await enviarOperacionAlBackend({
      action: "guardarGasto",
      gasto: nuevoGasto
    });
  });

  document.getElementById("btn-add-rubro")?.addEventListener("click", (e) => {
    e.preventDefault();
    window.abrirModalNuevoRubro();
  });

  document.getElementById("btn-prov-add-rubro")?.addEventListener("click", (e) => {
    e.preventDefault();
    window.abrirModalNuevoRubro();
  });

  document.getElementById("btn-cli-add-rubro")?.addEventListener("click", (e) => {
    e.preventDefault();
    window.abrirModalNuevoRubro();
  });

  document.getElementById("btn-cmp-add-rubro")?.addEventListener("click", (e) => {
    e.preventDefault();
    window.abrirModalNuevoRubro();
  });

  document.getElementById("form-proveedor")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const nombreTienda = (document.getElementById("prov-nombre")?.value || "").trim();
    const telefono = (document.getElementById("prov-telefono")?.value || "").trim();
    const productos = Array.from(
      document.querySelectorAll('#prov-productos-checklist input[type="checkbox"]:checked')
    ).map((cb) => cb.value);

    if (!nombreTienda) return;
    AppState.proveedores.unshift({
      id: uid("prv"),
      nombreTienda,
      telefono,
      productos,
      lat: AppState.coords?.lat,
      lng: AppState.coords?.lng
    });
    e.target.reset();
    saveState();
    renderTodo();
  });

  document.getElementById("form-cliente")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const nombreApellidos = (document.getElementById("cli-nombre")?.value || "").trim();
    const cedula = (document.getElementById("cli-cedula")?.value || "").trim();
    const telefono = (document.getElementById("cli-telefono")?.value || "").trim();
    const productos = Array.from(
      document.querySelectorAll('#cli-productos-checklist input[type="checkbox"]:checked')
    ).map((cb) => cb.value);

    if (!nombreApellidos) return;
    AppState.clientes.unshift({
      id: uid("cli"),
      nombreApellidos,
      cedula,
      telefono,
      productos,
      lat: AppState.coords?.lat,
      lng: AppState.coords?.lng
    });
    e.target.reset();
    saveState();
    renderTodo();
  });

  document.getElementById("form-reclamo")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const cliSel = document.getElementById("rec-cliente");
    const clienteId = cliSel?.value || "";
    const clienteObj = (AppState.clientes || []).find((c) => c.id === clienteId);
    const motivo = (document.getElementById("rec-motivo")?.value || "").trim();
    const monto = Number(document.getElementById("rec-monto")?.value || 0);
    if (!motivo) return;

    AppState.reclamos.unshift({
      id: uid("rec"),
      clienteId,
      clienteNombre: clienteObj?.nombreApellidos || "Cliente general",
      motivo,
      monto: Number.isFinite(monto) && monto > 0 ? monto : 0,
      estado: "Abierto",
      fecha: hoyISO()
    });
    e.target.reset();
    saveState();
    renderTodo();
  });

  document.getElementById("form-vehiculo")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const placa = (document.getElementById("veh-placa")?.value || "").trim().toUpperCase();
    const modelo = (document.getElementById("veh-modelo")?.value || "").trim();
    const poliza = (document.getElementById("veh-poliza")?.value || "").trim();
    const vencimiento = document.getElementById("veh-vencimiento")?.value || "";
    if (!placa) return;

    AppState.vehiculos.unshift({
      id: uid("veh"),
      placa,
      modelo,
      poliza,
      vencimiento,
      estado: "Activo"
    });
    e.target.reset();
    saveState();
    renderTodo();
  });

  document.getElementById("form-chat")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("chat-input");
    const texto = (input?.value || "").trim();
    if (!texto) return;

    const hora = new Date().toLocaleTimeString("es-VE", { hour: "2-digit", minute: "2-digit" });
    AppState.mensajes.push({
      id: uid("msg"),
      autor: "cesar (Mediador)",
      texto,
      hora,
      propio: true
    });
    if (input) input.value = "";
    saveState();
    renderChat();
  });
}

function normalizarEstadoSheets(st) {
  const toNum = (v, def = 0) => {
    const n = Number(String(v ?? "").replace(",", "."));
    return Number.isFinite(n) ? n : def;
  };

  const compras = Array.isArray(st.compras)
    ? st.compras.map((c, i) => {
        const kgTotales = toNum(c.kgTotales ?? c.kg_totales ?? c.kilos, 0);
        const cantidad = toNum(c.unidades ?? c.cantidad, 0);
        const totalUsd = toNum(c.total ?? c.totalUsd ?? c.total_usd, 0);
        const base = kgTotales > 0 ? kgTotales : cantidad;
        const precioCompraUsd =
          base > 0 ? Number((totalUsd / base).toFixed(4)) : toNum(c.precioCompraUsd, 0);

        return {
          ...c,
          id: String(c.id || c.id_compra || "").trim() || `lot-sh-${i + 1}`,
          time: c.time || c.fecha_hora || c.fecha || "",
          fecha: c.fecha || "",
          proveedorId: c.contraparteId || c.proveedorId || "",
          proveedorNombre: c.contraparteNombre || c.proveedorNombre || "Proveedor",
          producto: c.productoNombre || c.producto || "Producto",
          unidad: c.unidadMedida || c.unidad || "Paño",
          cantidad,
          kgPorPano:
            cantidad > 0 && kgTotales > 0
              ? Number((kgTotales / cantidad).toFixed(2))
              : toNum(c.kgPorPano, 0),
          kgTotales,
          precioCompraUsd,
          totalUsd,
          ubicacion: c.gps?.zona || c.ubicacion || "",
          lat: toNum(c.gps?.lat ?? c.lat, NaN),
          lng: toNum(c.gps?.lng ?? c.lng, NaN)
        };
      })
    : [];

  const ventas = Array.isArray(st.ventas)
    ? st.ventas.map((v, i) => {
        const kilos = toNum(v.kilos ?? v.kgTotales ?? v.kg, 0);
        const devKg = toNum(v.devolucionKg ?? v.mermaKg ?? v.devolucion_kg, 0);
        const totalNeto = toNum(v.total ?? v.totalVentaNetoUsd ?? v.total_venta_usd, 0);
        const baseKg = Math.max(0, kilos - devKg);
        const precio =
          baseKg > 0 ? Number((totalNeto / baseKg).toFixed(4)) : toNum(v.precioVentaUsd, 0);
        const abonoIni = toNum(v.abonoInicialUsd ?? v.abono, 0);
        const abonos = Array.isArray(v.abonos)
          ? v.abonos
          : abonoIni > 0
            ? [{ id: `abn-sh-${i + 1}`, fecha: v.fecha || "", monto: abonoIni }]
            : [];
        const abonadoTotal = abonos.reduce((acc, a) => acc + toNum(a.monto, 0), 0);
        const resta =
          v.restaUsd !== undefined && v.restaUsd !== ""
            ? toNum(v.restaUsd, Math.max(0, totalNeto - abonadoTotal))
            : Math.max(0, totalNeto - abonadoTotal);

        return {
          ...v,
          id: String(v.id || v.id_venta || "").trim() || `vta-sh-${i + 1}`,
          time: v.time || v.fecha_hora || v.fecha || "",
          fecha: v.fecha || "",
          clienteId: v.contraparteId || v.clienteId || "",
          clienteNombre: v.contraparteNombre || v.clienteNombre || "Cliente",
          producto: v.productoNombre || v.producto || "Producto",
          idProducto: v.idProducto || v.productoId || "",
          unidad: v.unidadMedida || v.unidad || "kg detallados",
          kilos,
          precioVentaUsd: precio,
          totalVentaNetoUsd: totalNeto,
          abonos,
          restaUsd: resta,
          devolucionKg: devKg,
          devolucionNota: v.devolucionNota || v.devolucion_nota || "",
          ubicacion: v.gps?.zona || v.ubicacion || "",
          lat: toNum(v.gps?.lat ?? v.lat, NaN),
          lng: toNum(v.gps?.lng ?? v.lng, NaN)
        };
      })
    : [];

  const gastos = Array.isArray(st.gastos)
    ? st.gastos.map((g, i) => ({
        ...g,
        id: String(g.id || g.id_gasto || "").trim() || `gst-sh-${i + 1}`,
        fecha: g.fecha || g.fecha_hora || "",
        concepto: g.concepto || g.descripcion || "Gasto",
        monto: toNum(g.monto ?? g.total ?? g.montoUsd, 0)
      }))
    : [];

  return {
    ...st,
    compras,
    ventas,
    gastos
  };
}

function fusionarDatosSinPerderLocales(st) {
  const clavesArreglos = [
    "proveedores",
    "clientes",
    "compras",
    "ventas",
    "gastos",
    "reclamos",
    "mensajes",
    "mermas",
    "vehiculos"
  ];

  clavesArreglos.forEach((clave) => {
    const entrante = Array.isArray(st[clave]) ? st[clave] : [];
    const actual = Array.isArray(AppState[clave]) ? AppState[clave] : [];

    if (entrante.length > 0) {
      const idsEntrantes = new Set(entrante.map((x) => x.id));
      const soloLocales = actual.filter((x) => x && x.id && !idsEntrantes.has(x.id));
      AppState[clave] = [...entrante, ...soloLocales];
    }
  });

  if (Array.isArray(st.catalogoMercancia) && st.catalogoMercancia.length > 0) {
    AppState.catalogoMercancia = st.catalogoMercancia;
  }

  saveState();
}

async function sincronizarDesdeSheets() {
  if (!CONFIG.API_URL || !navigator.onLine) return;

  try {
    const url =
      CONFIG.API_URL +
      (CONFIG.API_URL.indexOf("?") === -1 ? "?" : "&") +
      "action=syncAll&id_usuario=" +
      encodeURIComponent(CONFIG.MEDIDOR_ID) +
      "&pin=" +
      encodeURIComponent(CONFIG.MEDIDOR_PIN);

    const resp = await fetch(url);
    const data = await resp.json();
    if (!data || !data.state) return;

    const st = normalizarEstadoSheets(data.state);

    if (Array.isArray(st.personas) && st.personas.length) {
      const provs = st.personas
        .filter((p) => String(p.rol || "").toLowerCase() === "productor")
        .map((p) => ({
          id: p.id || uid("prv"),
          nombreTienda: p.nombre || "",
          telefono: String(p.telefono || ""),
          productos: [],
          zona: p.zonaAuto || p.zona || "",
          lat: Number(p.lat),
          lng: Number(p.lng)
        }));

      const clis = st.personas
        .filter((p) => String(p.rol || "").toLowerCase() === "comprador")
        .map((p) => ({
          id: p.id || uid("cli"),
          nombreApellidos: p.nombre || "",
          cedula: p.cedula || "",
          telefono: String(p.telefono || ""),
          ubicacion: p.zonaAuto || p.zona || "",
          productos: [],
          lat: Number(p.lat),
          lng: Number(p.lng)
        }));

      if (provs.length > 0) st.proveedores = provs;
      if (clis.length > 0) st.clientes = clis;
    }

    fusionarDatosSinPerderLocales(st);
    renderTodo();
  } catch (_) {}
}

// ===== 1. FORMATO DE TIEMPO dd:mm:aaaa: hh:mm EN COMPRA Y VENTA =====
function ahoraAeropuerto() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = String(d.getFullYear()).padStart(4, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}:${mm}:${yyyy}: ${hh}:${min}`;
}

function tickRelojEnVivo() {
  const txtAero = ahoraAeropuerto();
  const inp = document.getElementById("cmp-time");
  const inpVta = document.getElementById("vta-time");
  if (inp) inp.value = txtAero;
  if (inpVta) inpVta.value = txtAero;
}

// ===== 2. MODAL VISUAL DE RUBROS CON CASILLAS (SIN COMAS NI PROMPT) =====
let _rubroEditandoNombre = "";

function poblarChecksModalRubro(selCompra = [], selVenta = [], esQuesoDuro = false) {
  const contCompra = document.getElementById("rubro-checks-compra");
  const contVenta = document.getElementById("rubro-checks-venta");
  if (!contCompra || !contVenta) return;

  const baseCompra = esQuesoDuro
    ? ["Paño"]
    : Array.from(new Set([...(AppState.unidadesCompraCatalogo || ["Paño", "Piezas", "Caja", "Saco", "Bolsa", "Unidades"]), ...selCompra]));
  const baseVenta = Array.from(
    new Set([...(AppState.unidadesVentaCatalogo || ["Paño", "Piezas", "kg detallados", "Cartón", "Saco", "Unidades"]), ...selVenta])
  );

  contCompra.innerHTML = "";
  baseCompra.forEach((u) => {
    const lbl = document.createElement("label");
    lbl.className = "check-pill";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = u;
    cb.checked = esQuesoDuro ? u === "Paño" : selCompra.includes(u);
    cb.disabled = esQuesoDuro;
    const sp = document.createElement("span");
    sp.textContent = u;
    lbl.append(cb, sp);
    contCompra.appendChild(lbl);
  });

  contVenta.innerHTML = "";
  baseVenta.forEach((u) => {
    const lbl = document.createElement("label");
    lbl.className = "check-pill";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = u;
    cb.checked = selVenta.includes(u);
    const sp = document.createElement("span");
    sp.textContent = u;
    lbl.append(cb, sp);
    contVenta.appendChild(lbl);
  });
}

window.abrirModalNuevoRubro = function abrirModalNuevoRubro() {
  _rubroEditandoNombre = "";
  const modal = document.getElementById("modal-rubro");
  const titulo = document.getElementById("modal-rubro-titulo");
  const inpNombre = document.getElementById("rubro-nombre");
  const chkFrac = document.getElementById("rubro-fraccionamiento");

  if (titulo) titulo.textContent = "Nuevo Rubro";
  if (inpNombre) inpNombre.value = "";
  if (chkFrac) chkFrac.checked = true;
  poblarChecksModalRubro(["Paño", "Piezas"], ["Paño", "Piezas", "kg detallados"], false);
  modal?.classList.add("open");
};

window.editarRubroCatalogo = function editarRubroCatalogo(nombreActual) {
  const item = (AppState.catalogoMercancia || []).find(
    (r) => String(r.nombre || "").trim().toLowerCase() === String(nombreActual || "").trim().toLowerCase()
  );
  if (!item) return;

  _rubroEditandoNombre = item.nombre;
  const esQuesoDuro = String(item.nombre || "").trim().toLowerCase() === "queso duro";
  const modal = document.getElementById("modal-rubro");
  const titulo = document.getElementById("modal-rubro-titulo");
  const inpNombre = document.getElementById("rubro-nombre");
  const chkFrac = document.getElementById("rubro-fraccionamiento");

  if (titulo) titulo.textContent = `Editar Rubro · ${item.nombre}`;
  if (inpNombre) inpNombre.value = item.nombre;
  if (chkFrac) chkFrac.checked = Boolean(item.permiteDetallado);
  poblarChecksModalRubro(item.unidadesCompra || [], item.unidadesVenta || [], esQuesoDuro);
  modal?.classList.add("open");
};

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("btn-cerrar-rubro")?.addEventListener("click", () => {
    document.getElementById("modal-rubro")?.classList.remove("open");
  });

  document.getElementById("rubro-nombre")?.addEventListener("input", (e) => {
    const esQuesoDuro = String(e.target.value || "").trim().toLowerCase() === "queso duro";
    if (esQuesoDuro) {
      poblarChecksModalRubro(["Paño"], ["Paño", "kg detallados"], true);
    }
  });

  document.getElementById("form-rubro")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const nombre = (document.getElementById("rubro-nombre")?.value || "").trim();
    if (!nombre) return;

    const uCompra = Array.from(
      document.querySelectorAll('#rubro-checks-compra input[type="checkbox"]:checked')
    ).map((cb) => cb.value);

    const uVenta = Array.from(
      document.querySelectorAll('#rubro-checks-venta input[type="checkbox"]:checked')
    ).map((cb) => cb.value);

    const permiteDetallado = Boolean(document.getElementById("rubro-fraccionamiento")?.checked);

    if (_rubroEditandoNombre && _rubroEditandoNombre.toLowerCase() !== nombre.toLowerCase()) {
      AppState.catalogoMercancia = (AppState.catalogoMercancia || []).filter(
        (r) => String(r.nombre || "").trim().toLowerCase() !== _rubroEditandoNombre.toLowerCase()
      );
    }

    registrarRubroEnCatalogo(
      nombre,
      uCompra.length ? uCompra : ["Paño"],
      uVenta.length ? uVenta : ["Paño", "kg detallados"],
      permiteDetallado
    );

    _rubroEditandoNombre = "";
    document.getElementById("modal-rubro")?.classList.remove("open");
  });
});
