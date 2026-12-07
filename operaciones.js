const OperacionDraft = {
  compraPesos: [],
  ventaPesos: [],
  reclamoPesos: []
};

function getProductoById(id) {
  return AppState.productos.find((p) => p.id === id) || AppState.productos[0];
}

function getPersonaById(id) {
  return AppState.personas.find((p) => p.id === id);
}

function renderSelectsContrapartes() {
  const llenar = (tipoSelectId, destinoSelectId) => {
    const tipo = document.getElementById(tipoSelectId)?.value || "productor";
    const select = document.getElementById(destinoSelectId);
    if (!select) return;

    const filtrados = AppState.personas.filter((p) => p.rol === tipo);
    select.innerHTML = "";

    if (filtrados.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = `Sin ${tipo === "productor" ? "productores" : "compradores"} registrados`;
      select.appendChild(opt);
      return;
    }

    filtrados.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = `${p.nombre} (${p.zonaAuto || AppState.gps.zona})`;
      select.appendChild(opt);
    });
  };

  llenar("compra-tipo-contraparte", "compra-contraparte");
  llenar("venta-tipo-contraparte", "venta-contraparte");
}

function renderSelectsProductos() {
  const selects = [
    document.getElementById("compra-producto"),
    document.getElementById("venta-producto")
  ];

  selects.forEach((sel) => {
    if (!sel) return;
    sel.innerHTML = "";
    AppState.productos.forEach((prod) => {
      const opt = document.createElement("option");
      opt.value = prod.id;
      opt.textContent =
        prod.modalidad === "peso_variable"
          ? `${prod.nombre} [Paños / Peso Variable]`
          : `${prod.nombre} [Unidad Estándar]`;
      sel.appendChild(opt);
    });
  });

  ajustarCamposProducto("compra");
  ajustarCamposProducto("venta");
  renderListaProductosModal();
}

function ajustarCamposProducto(prefijo) {
  const prodId = document.getElementById(`${prefijo}-producto`)?.value;
  const prod = getProductoById(prodId);
  const esPesoVariable = prod && prod.modalidad === "peso_variable";

  const aeroPanel = document.getElementById(`${prefijo}-aeropuerto-panel`);
  if (aeroPanel) {
    aeroPanel.style.display = esPesoVariable ? "block" : "none";
  }

  const precioInput = document.getElementById(`${prefijo}-precio-unitario`);
  if (precioInput && Number(prod?.precioRef || 0) > 0 && Number(precioInput.value || 0) === 0) {
    precioInput.value = prod.precioRef;
  }

  calcularTotalOperacion(prefijo);
}

function renderChipsPesos(prefijo, arr) {
  const listEl = document.getElementById(`${prefijo}-pesos-list`);
  if (!listEl) return;
  listEl.innerHTML = "";

  arr.forEach((kg, idx) => {
    const chip = document.createElement("span");
    chip.className = "piece-chip";
    chip.innerHTML = `Paño #${idx + 1}: ${kg.toFixed(2)} kg <button type="button" aria-label="Quitar">×</button>`;
    chip.querySelector("button").addEventListener("click", () => {
      arr.splice(idx, 1);
      renderChipsPesos(prefijo, arr);
      calcularTotalOperacion(prefijo);
    });
    listEl.appendChild(chip);
  });

  const sumaKg = arr.reduce((a, b) => a + b, 0);
  const countEl = document.getElementById(`${prefijo}-aero-count`);
  const kgEl = document.getElementById(`${prefijo}-aero-kg`);
  if (countEl) countEl.textContent = String(arr.length);
  if (kgEl) kgEl.textContent = sumaKg.toFixed(2);
}

function calcularTotalOperacion(prefijo) {
  const pesos = prefijo === "compra" ? OperacionDraft.compraPesos : OperacionDraft.ventaPesos;
  const sumaKg = pesos.reduce((a, b) => a + b, 0);
  const tarifaKg = Number(document.getElementById(`${prefijo}-tarifa-kg-input`)?.value || 0);
  const precioUnit = Number(document.getElementById(`${prefijo}-precio-unitario`)?.value || 0);
  const unidades = Number(document.getElementById(`${prefijo}-unidades-fijas`)?.value || 0);

  const subtotalKg = sumaKg * tarifaKg;
  const subtotalUnidades = unidades * precioUnit;
  const total = subtotalKg + subtotalUnidades;

  const aeroTotalEl = document.getElementById(`${prefijo}-aero-total`);
  if (aeroTotalEl) aeroTotalEl.textContent = fmtMoney(subtotalKg);

  const totalDisplay = document.getElementById(`${prefijo}-total-display`);
  if (totalDisplay) totalDisplay.textContent = fmtMoney(total);

  return { total, sumaKg, unidades, pesos: [...pesos] };
}

// EVENTOS DE COMPRAS
function initComprasEvents() {
  document.getElementById("compra-tipo-contraparte")?.addEventListener("change", () => {
    renderSelectsContrapartes();
  });

  document.getElementById("compra-producto")?.addEventListener("change", () => {
    ajustarCamposProducto("compra");
  });

  ["compra-tarifa-kg-input", "compra-precio-unitario", "compra-unidades-fijas"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => calcularTotalOperacion("compra"));
  });

  document.getElementById("btn-compra-add-peso")?.addEventListener("click", () => {
    const input = document.getElementById("compra-peso-input");
    const val = parseFloat(input.value);
    if (!isNaN(val) && val > 0) {
      OperacionDraft.compraPesos.push(val);
      input.value = "";
      input.focus();
      renderChipsPesos("compra", OperacionDraft.compraPesos);
      calcularTotalOperacion("compra");
    }
  });

  document.getElementById("btn-compra-clear-pesos")?.addEventListener("click", () => {
    OperacionDraft.compraPesos = [];
    renderChipsPesos("compra", OperacionDraft.compraPesos);
    calcularTotalOperacion("compra");
  });

  document.getElementById("btn-guardar-compra")?.addEventListener("click", () => {
    const contraparteId = document.getElementById("compra-contraparte")?.value;
    const persona = getPersonaById(contraparteId);
    const prod = getProductoById(document.getElementById("compra-producto")?.value);
    const fecha = document.getElementById("compra-fecha")?.value || hoyISO();
    const calc = calcularTotalOperacion("compra");

    if (!persona) {
      alert("Seleccione una contraparte registrada en el padrón.");
      return;
    }
    if (calc.total <= 0) {
      alert("Ingrese paños pesados o unidades/precio antes de guardar la compra.");
      return;
    }

    const registro = {
      id: uid("cmp"),
      fecha,
      contraparteId: persona.id,
      contraparteNombre: persona.nombre,
      rolContraparte: persona.rol,
      productoId: prod.id,
      productoNombre: prod.nombre,
      pesos: calc.pesos,
      kgTotales: calc.sumaKg,
      unidades: calc.unidades,
      total: calc.total,
      gps: { ...AppState.gps }
    };

    persona.zonaAuto = AppState.gps.zona;
    persona.lat = AppState.gps.lat;
    persona.lng = AppState.gps.lng;

    AppState.compras.unshift(registro);
    OperacionDraft.compraPesos = [];
    renderChipsPesos("compra", []);
    document.getElementById("compra-unidades-fijas").value = "0";
    calcularTotalOperacion("compra");

    saveState();
    renderTodo();
    apiCall({ action: "saveCompra", registro });
  });

  document.getElementById("btn-filtrar-compras")?.addEventListener("click", renderCompras);
  document.getElementById("btn-limpiar-filtro-compras")?.addEventListener("click", () => {
    document.getElementById("compras-desde").value = "";
    document.getElementById("compras-hasta").value = "";
    renderCompras();
  });
}

function renderCompras() {
  const tbody = document.getElementById("compras-tbody");
  if (!tbody) return;

  const desde = document.getElementById("compras-desde")?.value || "";
  const hasta = document.getElementById("compras-hasta")?.value || "";

  const lista = AppState.compras.filter((c) => {
    if (desde && c.fecha < desde) return false;
    if (hasta && c.fecha > hasta) return false;
    return true;
  });

  tbody.innerHTML = "";
  lista.forEach((c) => {
    const tr = document.createElement("tr");
    const detallePartes = [];
    if (c.pesos && c.pesos.length > 0) {
      detallePartes.push(`${c.pesos.length} paños (${c.kgTotales.toFixed(2)} kg)`);
    }
    if (c.unidades > 0) {
      detallePartes.push(`${c.unidades} und.`);
    }

    tr.innerHTML = `
      <td>${c.fecha}</td>
      <td>${c.contraparteNombre} <small>(${c.rolContraparte})</small></td>
      <td>${c.productoNombre}</td>
      <td>${detallePartes.join(" · ") || "—"}</td>
      <td><strong>${fmtMoney(c.total)}</strong></td>
      <td>
        <button type="button" class="btn-secondary btn-reclamo-op">Reclamo</button>
        <button type="button" class="btn-danger-outline btn-del-compra">Eliminar</button>
      </td>
    `;

    tr.querySelector(".btn-reclamo-op").addEventListener("click", () => {
      abrirReclamoRapido("compra", c.id, `Compra #${c.id.slice(-4)} — ${c.contraparteNombre}`);
    });

    tr.querySelector(".btn-del-compra").addEventListener("click", () => {
      if (confirm("¿Eliminar este registro de compra?")) {
        AppState.compras = AppState.compras.filter((x) => x.id !== c.id);
        saveState();
        renderTodo();
      }
    });

    tbody.appendChild(tr);
  });
}

// EVENTOS DE VENTAS / ORDEN DE DESPACHO
function initVentasEvents() {
  document.getElementById("venta-tipo-contraparte")?.addEventListener("change", () => {
    renderSelectsContrapartes();
  });

  document.getElementById("venta-producto")?.addEventListener("change", () => {
    ajustarCamposProducto("venta");
  });

  ["venta-tarifa-kg-input", "venta-precio-unitario", "venta-unidades-fijas"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => calcularTotalOperacion("venta"));
  });

  document.getElementById("btn-venta-add-peso")?.addEventListener("click", () => {
    const input = document.getElementById("venta-peso-input");
    const val = parseFloat(input.value);
    if (!isNaN(val) && val > 0) {
      OperacionDraft.ventaPesos.push(val);
      input.value = "";
      input.focus();
      renderChipsPesos("venta", OperacionDraft.ventaPesos);
      calcularTotalOperacion("venta");
    }
  });

  document.getElementById("btn-venta-clear-pesos")?.addEventListener("click", () => {
    OperacionDraft.ventaPesos = [];
    renderChipsPesos("venta", OperacionDraft.ventaPesos);
    calcularTotalOperacion("venta");
  });

  document.getElementById("btn-guardar-venta")?.addEventListener("click", () => {
    const ordenRaw = document.getElementById("venta-orden")?.value.trim();
    const orden = ordenRaw || `OD-${String(AppState.ventas.length + 1).padStart(4, "0")}`;
    const persona = getPersonaById(document.getElementById("venta-contraparte")?.value);
    const prod = getProductoById(document.getElementById("venta-producto")?.value);
    const fecha = document.getElementById("venta-fecha")?.value || hoyISO();
    const calc = calcularTotalOperacion("venta");

    if (!persona) {
      alert("Seleccione una contraparte registrada en el padrón.");
      return;
    }
    if (calc.total <= 0) {
      alert("Cargue paños o unidades con precio antes de registrar la Orden de Despacho.");
      return;
    }

    const registro = {
      id: uid("vta"),
      ordenDespacho: orden,
      fecha,
      contraparteId: persona.id,
      contraparteNombre: persona.nombre,
      rolContraparte: persona.rol,
      productoId: prod.id,
      productoNombre: prod.nombre,
      pesos: calc.pesos,
      kgTotales: calc.sumaKg,
      unidades: calc.unidades,
      total: calc.total,
      gps: { ...AppState.gps }
    };

    persona.zonaAuto = AppState.gps.zona;
    persona.lat = AppState.gps.lat;
    persona.lng = AppState.gps.lng;

    AppState.ventas.unshift(registro);
    OperacionDraft.ventaPesos = [];
    renderChipsPesos("venta", []);
    document.getElementById("venta-orden").value = "";
    document.getElementById("venta-unidades-fijas").value = "0";
    calcularTotalOperacion("venta");

    saveState();
    renderTodo();
    apiCall({ action: "saveVenta", registro });
  });
}

function renderVentas() {
  const tbody = document.getElementById("ventas-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  AppState.ventas.forEach((v) => {
    const tr = document.createElement("tr");
    const detalle = [];
    if (v.pesos && v.pesos.length > 0) detalle.push(`${v.pesos.length} paños (${v.kgTotales.toFixed(2)} kg)`);
    if (v.unidades > 0) detalle.push(`${v.unidades} und.`);

    tr.innerHTML = `
      <td><strong>${v.ordenDespacho}</strong></td>
      <td>${v.fecha}</td>
      <td>${v.contraparteNombre}</td>
      <td>${v.productoNombre}</td>
      <td>${detalle.join(" · ") || "—"}</td>
      <td><strong>${fmtMoney(v.total)}</strong></td>
      <td>
        <button type="button" class="btn-secondary btn-reclamo-op">Reclamo</button>
        <button type="button" class="btn-danger-outline btn-del-venta">Eliminar</button>
      </td>
    `;

    tr.querySelector(".btn-reclamo-op").addEventListener("click", () => {
      abrirReclamoRapido("venta", v.id, `Orden ${v.ordenDespacho} — ${v.contraparteNombre}`);
    });

    tr.querySelector(".btn-del-venta").addEventListener("click", () => {
      if (confirm("¿Eliminar esta Orden de Despacho?")) {
        AppState.ventas = AppState.ventas.filter((x) => x.id !== v.id);
        saveState();
        renderTodo();
      }
    });

    tbody.appendChild(tr);
  });
}

// GASTOS CON FILTRO DESDE - HASTA
function initGastosEvents() {
  document.getElementById("form-gasto")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const concepto = document.getElementById("gasto-concepto").value.trim();
    const monto = Number(document.getElementById("gasto-monto").value);
    const fecha = document.getElementById("gasto-fecha").value || hoyISO();

    if (!concepto || monto <= 0) return;

    const item = { id: uid("gst"), concepto, monto, fecha };
    AppState.gastos.unshift(item);
    e.target.reset();
    document.getElementById("gasto-fecha").value = hoyISO();
    saveState();
    renderTodo();
    apiCall({ action: "saveGasto", item });
  });

  document.getElementById("btn-filtrar-gastos")?.addEventListener("click", renderGastos);
  document.getElementById("btn-limpiar-filtro-gastos")?.addEventListener("click", () => {
    document.getElementById("gastos-desde").value = "";
    document.getElementById("gastos-hasta").value = "";
    renderGastos();
  });
}

function renderGastos() {
  const tbody = document.getElementById("gastos-tbody");
  if (!tbody) return;

  const desde = document.getElementById("gastos-desde")?.value || "";
  const hasta = document.getElementById("gastos-hasta")?.value || "";

  const lista = AppState.gastos.filter((g) => {
    if (desde && g.fecha < desde) return false;
    if (hasta && g.fecha > hasta) return false;
    return true;
  });

  tbody.innerHTML = "";
  lista.forEach((g) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${g.fecha}</td>
      <td>${g.concepto}</td>
      <td><strong>${fmtMoney(g.monto)}</strong></td>
      <td><button type="button" class="btn-danger-outline btn-del-gasto">Eliminar</button></td>
    `;
    tr.querySelector(".btn-del-gasto").addEventListener("click", () => {
      if (confirm("¿Eliminar este gasto?")) {
        AppState.gastos = AppState.gastos.filter((x) => x.id !== g.id);
        saveState();
        renderTodo();
      }
    });
    tbody.appendChild(tr);
  });
}

// PERSONAS, PIN Y ELIMINACIÓN EN PADRÓN
function initPersonasEvents() {
  document.getElementById("form-persona")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const nombre = document.getElementById("persona-nombre").value.trim();
    const rol = document.getElementById("persona-rol").value; // Solo 'productor' o 'comprador'
    const telefono = document.getElementById("persona-telefono").value.trim();
    const pin = document.getElementById("persona-pin").value.trim();

    if (!/^\d{4}$/.test(pin)) {
      alert("El PIN debe tener exactamente 4 dígitos numéricos.");
      return;
    }

    const nueva = {
      id: uid("per"),
      nombre,
      rol: rol === "comprador" ? "comprador" : "productor",
      telefono,
      pin,
      zonaAuto: AppState.gps.zona,
      lat: AppState.gps.lat,
      lng: AppState.gps.lng
    };

    AppState.personas.push(nueva);
    e.target.reset();
    saveState();
    renderTodo();
    apiCall({ action: "savePersona", persona: nueva });
  });
}

function renderPersonas() {
  const tbody = document.getElementById("personas-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  AppState.personas.forEach((p) => {
    const met = calcularMetricasContraparte(p);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><span class="semaforo semaforo-${met.estado}">${met.etiqueta}</span></td>
      <td><strong>${p.nombre}</strong></td>
      <td>${p.rol === "comprador" ? "Comprador" : "Productor"}</td>
      <td>${p.zonaAuto || AppState.gps.zona}</td>
      <td>${met.frecuenciaTexto}</td>
      <td><code>${p.pin}</code></td>
      <td><button type="button" class="btn-danger-outline btn-del-persona">Eliminar</button></td>
    `;

    tr.querySelector(".btn-del-persona").addEventListener("click", () => {
      if (confirm(`¿Eliminar a "${p.nombre}" del padrón?`)) {
        AppState.personas = AppState.personas.filter((x) => x.id !== p.id);
        saveState();
        renderTodo();
        apiCall({ action: "deletePersona", id: p.id });
      }
    });

    tbody.appendChild(tr);
  });
}

// MODAL DE TIPOS DE PRODUCTO
function initProductosModal() {
  const modal = document.getElementById("modal-productos");
  document.getElementById("btn-open-product-manager")?.addEventListener("click", () => {
    modal.classList.remove("hidden");
    renderListaProductosModal();
  });
  document.getElementById("btn-close-modal-productos")?.addEventListener("click", () => {
    modal.classList.add("hidden");
  });

  document.getElementById("form-nuevo-producto")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const nombre = document.getElementById("prod-nombre").value.trim();
    const modalidad = document.getElementById("prod-modalidad").value;
    const precioRef = Number(document.getElementById("prod-precio-ref").value || 0);
    if (!nombre) return;

    AppState.productos.push({
      id: uid("prod"),
      nombre,
      modalidad,
      precioRef
    });
    e.target.reset();
    saveState();
    renderSelectsProductos();
  });
}

function renderListaProductosModal() {
  const ul = document.getElementById("lista-productos-config");
  if (!ul) return;
  ul.innerHTML = "";
  AppState.productos.forEach((p) => {
    const li = document.createElement("li");
    li.textContent = `${p.nombre} — ${
      p.modalidad === "peso_variable" ? "Paños / Peso Variable" : "Unidad Estándar"
    } (Ref: ${fmtMoney(p.precioRef)})`;
    ul.appendChild(li);
  });
}

// VEHÍCULOS CON POSTURA ASEGURADORA
function initVehiculosEvents() {
  document.getElementById("form-vehiculo")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const veh = {
      id: uid("veh"),
      placa: document.getElementById("veh-placa").value.trim().toUpperCase(),
      marcaModelo: document.getElementById("veh-marca-modelo").value.trim(),
      aseguradora: document.getElementById("veh-aseguradora").value.trim(),
      poliza: document.getElementById("veh-poliza").value.trim(),
      cobertura: document.getElementById("veh-cobertura").value,
      vencimiento: document.getElementById("veh-vencimiento").value,
      km: Number(document.getElementById("veh-km").value || 0),
      mantenimiento: document.getElementById("veh-mantenimiento").value
    };
    AppState.vehiculos.unshift(veh);
    e.target.reset();
    saveState();
    renderVehiculos();
    apiCall({ action: "saveVehiculo", veh });
  });
}

function renderVehiculos() {
  const tbody = document.getElementById("vehiculos-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  const hoy = new Date();
  AppState.vehiculos.forEach((v) => {
    const venc = new Date(v.vencimiento);
    const diasRestantes = Math.ceil((venc - hoy) / 86400000);
    let badgeClass = "semaforo-verde";
    let estadoPoliza = `Vigente (${diasRestantes}d)`;
    if (diasRestantes < 0) {
      badgeClass = "semaforo-rojo";
      estadoPoliza = `VENCIDA (${Math.abs(diasRestantes)}d)`;
    } else if (diasRestantes <= 20) {
      badgeClass = "semaforo-amarillo";
      estadoPoliza = `Por vencer (${diasRestantes}d)`;
    }

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${v.placa}</strong><br><small>${v.marcaModelo}</small></td>
      <td>${v.aseguradora}<br><small>Póliza: ${v.poliza}</small></td>
      <td>${v.cobertura}</td>
      <td><span class="semaforo ${badgeClass}">${estadoPoliza}</span><br><small>Vence: ${v.vencimiento}</small></td>
      <td>${Number(v.km).toLocaleString()} km<br><small>Mtto: ${v.mantenimiento}</small></td>
    `;
    tbody.appendChild(tr);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initComprasEvents();
  initVentasEvents();
  initGastosEvents();
  initPersonasEvents();
  initProductosModal();
  initVehiculosEvents();
});
