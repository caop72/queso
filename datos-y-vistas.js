window.CONFIG = window.CONFIG || {
  API_URL: "",
  MEDIDOR_ID: "USR-0002",
  MEDIDOR_PIN: "1234"
};

const STORAGE_KEY_STATE = "la_quesera_state_v1";
const STORAGE_KEY_QUEUE = "la_quesera_pendiente_sync_v1";

window.AppState = window.AppState || {
  pinAcceso: "1234",
  tasaCambio: 48.5,
  coords: { lat: 9.9115, lng: -67.3536 },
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

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(window.AppState));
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
    tr.innerHTML = `
      <td><strong>${p.nombreTienda}</strong></td>
      <td>${p.telefono || "—"}</td>
      <td>${prods}</td>
      <td>
        <button type="button" class="btn-danger-outline btn-del-prov">Eliminar</button>
      </td>
    `;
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
    tr.innerHTML = `
      <td><strong>${c.nombreApellidos}</strong></td>
      <td>${c.cedula || "—"}</td>
      <td>${c.telefono || "—"}</td>
      <td>${prods}</td>
      <td>
        <button type="button" class="btn-danger-outline btn-del-cli">Eliminar</button>
      </td>
    `;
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

  if (selProv) {
    const prev = selProv.value;
    const provs = AppState.proveedores || [];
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
}

function capturarGeolocalizacionActual(timeoutMs = 6000) {
  return new Promise((resolve) => {
    const fallback = {
      lat: Number(AppState.coords?.lat) || 9.9115,
      lng: Number(AppState.coords?.lng) || -67.3536,
      zona: `${Number(AppState.coords?.lat || 9.9115).toFixed(4)}, ${Number(AppState.coords?.lng || -67.3536).toFixed(4)}`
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

window.renderCompras = function renderCompras() {
  const tbody = document.getElementById("compras-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.compras || []).forEach((c) => {
    const tr = document.createElement("tr");
    const ubiTxt = c.ubicacion || (c.lat && c.lng ? `${Number(c.lat).toFixed(4)}, ${Number(c.lng).toFixed(4)}` : "—");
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
      <td>
        <button type="button" class="btn-danger-outline btn-del-cmp">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-del-cmp")?.addEventListener("click", () => {
      if (!confirm(`¿Eliminar compra ${c.id}?`)) return;
      AppState.compras = AppState.compras.filter((x) => x.id !== c.id);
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
    tr.innerHTML = `
      <td>${v.time || v.fecha || "—"}</td>
      <td><strong>${v.clienteNombre || "Cliente"}</strong></td>
      <td>${v.producto || "Producto"}</td>
      <td>${fmtNum(v.kilos, 2)} ${v.unidad || "kg"}</td>
      <td><strong>${fmtUSD(v.totalVentaNetoUsd)}</strong></td>
      <td>${fmtUSD(v.restaUsd)}</td>
      <td>
        <button type="button" class="btn-danger-outline btn-del-vta">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-del-vta")?.addEventListener("click", () => {
      if (!confirm(`¿Eliminar venta ${v.id}?`)) return;
      AppState.ventas = AppState.ventas.filter((x) => x.id !== v.id);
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

window.actualizarMapaYSubvistas = function actualizarMapaYSubvistas() {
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
  }

  setTimeout(() => {
    window._mapaOperativo?.invalidateSize();
  }, 80);

  window._mapaMarkersLayer.clearLayers();
  const filtro = document.getElementById("mapa-filtro-tipo")?.value || "todos";
  const puntos = [];

  if (filtro === "todos" || filtro === "proveedores") {
    (AppState.proveedores || []).forEach((p) => {
      if (typeof p.lat === "number" && typeof p.lng === "number" && !Number.isNaN(p.lat) && !Number.isNaN(p.lng)) {
        L.marker([p.lat, p.lng])
          .bindPopup(`<strong>Proveedor:</strong> ${p.nombreTienda}<br>Tel: ${p.telefono || "—"}`)
          .addTo(window._mapaMarkersLayer);
        puntos.push([p.lat, p.lng]);
      }
    });
  }

  if (filtro === "todos" || filtro === "compradores") {
    (AppState.clientes || []).forEach((c) => {
      if (typeof c.lat === "number" && typeof c.lng === "number" && !Number.isNaN(c.lat) && !Number.isNaN(c.lng)) {
        L.marker([c.lat, c.lng])
          .bindPopup(`<strong>Cliente:</strong> ${c.nombreApellidos}<br>RIF/CI: ${c.cedula || "—"}`)
          .addTo(window._mapaMarkersLayer);
        puntos.push([c.lat, c.lng]);
      }
    });
  }

  if (filtro === "todos" || filtro === "compras") {
    (AppState.compras || []).forEach((cmp) => {
      if (typeof cmp.lat === "number" && typeof cmp.lng === "number" && !Number.isNaN(cmp.lat) && !Number.isNaN(cmp.lng)) {
        L.marker([cmp.lat, cmp.lng])
          .bindPopup(`<strong>Compra:</strong> ${cmp.producto} (${fmtNum(cmp.kgTotales, 2)} kg)<br>Proveedor: ${cmp.proveedorNombre}<br>Total: ${fmtUSD(cmp.totalUsd)}`)
          .addTo(window._mapaMarkersLayer);
        puntos.push([cmp.lat, cmp.lng]);
      }
    });
  }

  if (puntos.length > 0) {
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

  document.getElementById("mapa-filtro-tipo")?.addEventListener("change", () => {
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

    const nuevaVenta = {
      id: uid("vta"),
      tipo: "venta",
      time: ahoraTexto(),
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
      lat: AppState.coords?.lat,
      lng: AppState.coords?.lng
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
      AppState.proveedores = st.personas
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

      AppState.clientes = st.personas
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
    }

    if (Array.isArray(st.proveedores)) AppState.proveedores = st.proveedores;
    if (Array.isArray(st.clientes)) AppState.clientes = st.clientes;
    if (Array.isArray(st.catalogoMercancia) && st.catalogoMercancia.length) {
      AppState.catalogoMercancia = st.catalogoMercancia;
    }
    if (Array.isArray(st.compras)) AppState.compras = st.compras;
    if (Array.isArray(st.ventas)) AppState.ventas = st.ventas;
    if (Array.isArray(st.gastos)) AppState.gastos = st.gastos;
    if (Array.isArray(st.reclamos)) AppState.reclamos = st.reclamos;
    if (Array.isArray(st.mensajes)) AppState.mensajes = st.mensajes;
    if (Array.isArray(st.mermas)) AppState.mermas = st.mermas;
    if (Array.isArray(st.vehiculos)) AppState.vehiculos = st.vehiculos;

    saveState();
    renderTodo();
  } catch (_) {}
}

function tickRelojEnVivo() {
  const txt = ahoraTexto();
  const badge = document.getElementById("cmp-time-badge");
  const inp = document.getElementById("cmp-time");
  if (badge) badge.textContent = `Time: ${txt}`;
  if (inp) inp.value = txt;
}

document.addEventListener("DOMContentLoaded", () => {
  cargarStateLocal();
  asegurarCatalogosBase();
  eliminarBotonesMasProhibidos();
  initNavegacion();
  initFormulariosSecundarios();
  tickRelojEnVivo();
  setInterval(tickRelojEnVivo, 1000);
  window.addEventListener("online", () => {
    procesarColaPendiente();
  });
  window.addEventListener("offline", actualizarBadgesRed);
  renderTodo();
  procesarColaPendiente();
  sincronizarDesdeSheets();
});
