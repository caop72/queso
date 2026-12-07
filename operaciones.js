const OperacionDraft = {
  opPesos: [],
  reclamoPesos: []
};

function getProductoById(id) {
  return AppState.productos.find((p) => p.id === id) || AppState.productos[0];
}

function getPersonaById(id) {
  return AppState.personas.find((p) => p.id === id);
}

function renderSelectContraparteOperacion() {
  const tipoOp = document.getElementById("op-tipo")?.value || "compra";
  const rolEsperado = tipoOp === "compra" ? "productor" : "comprador";

  const labelEl = document.getElementById("op-contraparte-label");
  if (labelEl) {
    labelEl.textContent =
      rolEsperado === "productor" ? "2. Seleccionar Productor" : "2. Seleccionar Comprador";
  }

  const ordenGroup = document.getElementById("op-orden-group");
  if (ordenGroup) {
    ordenGroup.style.display = tipoOp === "venta" ? "flex" : "none";
  }

  const select = document.getElementById("op-contraparte");
  if (!select) return;

  const filtrados = AppState.personas.filter((p) => p.rol === rolEsperado);
  select.innerHTML = "";

  if (filtrados.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent =
      rolEsperado === "productor"
        ? "Sin productores registrados en el padrón"
        : "Sin compradores registrados en el padrón";
    select.appendChild(opt);
    return;
  }

  filtrados.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = `${p.nombre} (${p.zonaAuto || AppState.gps.zona})`;
    select.appendChild(opt);
  });
}

function renderSelectsProductos() {
  const sel = document.getElementById("op-producto");
  if (sel) {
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
  }

  ajustarCamposProductoOperacion();
  renderListaProductosModal();
}

function ajustarCamposProductoOperacion() {
  const prodId = document.getElementById("op-producto")?.value;
  const prod = getProductoById(prodId);
  const esPesoVariable = prod && prod.modalidad === "peso_variable";

  const aeroPanel = document.getElementById("op-aeropuerto-panel");
  if (aeroPanel) {
    aeroPanel.style.display = esPesoVariable ? "block" : "none";
  }

  const precioInput = document.getElementById("op-precio-unitario");
  if (precioInput && Number(prod?.precioRef || 0) > 0 && Number(precioInput.value || 0) === 0) {
    precioInput.value = prod.precioRef;
  }

  calcularTotalOperacion();
}

function renderChipsPesosOperacion() {
  const listEl = document.getElementById("op-pesos-list");
  if (!listEl) return;
  listEl.innerHTML = "";

  OperacionDraft.opPesos.forEach((kg, idx) => {
    const chip = document.createElement("span");
    chip.className = "piece-chip";
    chip.innerHTML = `Paño #${idx + 1}: ${kg.toFixed(2)} kg <button type="button" aria-label="Quitar">×</button>`;
    chip.querySelector("button").addEventListener("click", () => {
      OperacionDraft.opPesos.splice(idx, 1);
      renderChipsPesosOperacion();
      calcularTotalOperacion();
    });
    listEl.appendChild(chip);
  });

  const sumaKg = OperacionDraft.opPesos.reduce((a, b) => a + b, 0);
  const countEl = document.getElementById("op-aero-count");
  const kgEl = document.getElementById("op-aero-kg");
  if (countEl) countEl.textContent = String(OperacionDraft.opPesos.length);
  if (kgEl) kgEl.textContent = sumaKg.toFixed(2);
}

function calcularTotalOperacion() {
  const sumaKg = OperacionDraft.opPesos.reduce((a, b) => a + b, 0);
  const tarifaKg = Number(document.getElementById("op-tarifa-kg-input")?.value || 0);
  const precioUnit = Number(document.getElementById("op-precio-unitario")?.value || 0);
  const unidades = Number(document.getElementById("op-unidades-fijas")?.value || 0);

  const subtotalKg = sumaKg * tarifaKg;
  const subtotalUnidades = unidades * precioUnit;
  const total = subtotalKg + subtotalUnidades;

  const aeroTotalEl = document.getElementById("op-aero-total");
  if (aeroTotalEl) aeroTotalEl.textContent = fmtMoney(subtotalKg);

  const totalDisplay = document.getElementById("op-total-display");
  if (totalDisplay) totalDisplay.textContent = fmtMoney(total);

  return { total, sumaKg, unidades, pesos: [...OperacionDraft.opPesos] };
}

function initOperacionesEvents() {
  document.getElementById("op-tipo")?.addEventListener("change", () => {
    renderSelectContraparteOperacion();
  });

  document.getElementById("op-producto")?.addEventListener("change", () => {
    ajustarCamposProductoOperacion();
  });

  ["op-tarifa-kg-input", "op-precio-unitario", "op-unidades-fijas"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", calcularTotalOperacion);
  });

  document.getElementById("btn-op-add-peso")?.addEventListener("click", () => {
    const input = document.getElementById("op-peso-input");
    const val = parseFloat(input.value);
    if (!isNaN(val) && val > 0) {
      OperacionDraft.opPesos.push(val);
      input.value = "";
      input.focus();
      renderChipsPesosOperacion();
      calcularTotalOperacion();
    }
  });

  document.getElementById("btn-op-clear-pesos")?.addEventListener("click", () => {
    OperacionDraft.opPesos = [];
    renderChipsPesosOperacion();
    calcularTotalOperacion();
  });

  document.getElementById("btn-guardar-operacion")?.addEventListener("click", async () => {
    const tipoOp = document.getElementById("op-tipo")?.value || "compra";
    const persona = getPersonaById(document.getElementById("op-contraparte")?.value);
    const prod = getProductoById(document.getElementById("op-producto")?.value);
    const fecha = document.getElementById("op-fecha")?.value || hoyISO();
    const calc = calcularTotalOperacion();

    if (!persona) {
      alert(
        tipoOp === "compra"
          ? "Seleccione un productor registrado en el padrón."
          : "Seleccione un comprador registrado en el padrón."
      );
      return;
    }

    if (calc.total <= 0) {
      alert("Ingrese paños pesados o unidades con precio/costo antes de guardar.");
      return;
    }

    persona.zonaAuto = AppState.gps.zona;
    persona.lat = AppState.gps.lat;
    persona.lng = AppState.gps.lng;

    const kilosTotales = calc.sumaKg > 0 ? calc.sumaKg : calc.unidades;
    const precioUnitario = kilosTotales > 0 ? Number((calc.total / kilosTotales).toFixed(4)) : 0;

    if (tipoOp === "compra") {
      const registro = {
        id: uid("cmp"),
        tipoOp: "compra",
        fecha,
        contraparteId: persona.id,
        contraparteNombre: persona.nombre,
        rolContraparte: "productor",
        productoId: prod.id,
        productoNombre: prod.nombre,
        pesos: calc.pesos,
        kgTotales: calc.sumaKg,
        unidades: calc.unidades,
        total: calc.total,
        gps: { ...AppState.gps }
      };
      AppState.compras.unshift(registro);
      saveState();
      renderTodo();

      await apiCall({
        action: "registrarCompra",
        datos: {
          fecha_hora: fecha,
          id_productor: persona.id,
          nombre_productor: persona.nombre,
          variedad: prod.nombre,
          kilos: kilosTotales,
          precio_unitario: precioUnitario,
          moneda: "USD",
          tasa_cambio: 1,
          lat: AppState.gps.lat,
          lng: AppState.gps.lng,
          notas: JSON.stringify({ pesos: calc.pesos, unidades: calc.unidades, zona: AppState.gps.zona })
        }
      });
      await sincronizarTodo();
    } else {
      const ordenRaw = document.getElementById("op-orden")?.value.trim();
      const orden = ordenRaw || `OD-${String(AppState.ventas.length + 1).padStart(4, "0")}`;
      const registro = {
        id: uid("vta"),
        tipoOp: "venta",
        ordenDespacho: orden,
        fecha,
        contraparteId: persona.id,
        contraparteNombre: persona.nombre,
        rolContraparte: "comprador",
        productoId: prod.id,
        productoNombre: prod.nombre,
        pesos: calc.pesos,
        kgTotales: calc.sumaKg,
        unidades: calc.unidades,
        total: calc.total,
        gps: { ...AppState.gps }
      };
      AppState.ventas.unshift(registro);
      saveState();
      renderTodo();

      await apiCall({
        action: "registrarVentaYDespacho",
        datos: {
          fecha_hora: fecha,
          id_orden_despacho: orden,
          id_comprador: persona.id,
          nombre_comprador: persona.nombre,
          variedad: prod.nombre,
          kilos: kilosTotales,
          precio_unitario: precioUnitario,
          moneda: "USD",
          tasa_cambio: 1,
          lat: AppState.gps.lat,
          lng: AppState.gps.lng,
          notas: JSON.stringify({ pesos: calc.pesos, unidades: calc.unidades, zona: AppState.gps.zona })
        }
      });
      await sincronizarTodo();
    }

    OperacionDraft.opPesos = [];
    renderChipsPesosOperacion();
    document.getElementById("op-orden").value = "";
    document.getElementById("op-unidades-fijas").value = "0";
    calcularTotalOperacion();
  });

  document.getElementById("btn-filtrar-op")?.addEventListener("click", renderOperaciones);
  document.getElementById("btn-limpiar-filtro-op")?.addEventListener("click", () => {
    document.getElementById("op-filtro-tipo").value = "todos";
    document.getElementById("op-desde").value = "";
    document.getElementById("op-hasta").value = "";
    renderOperaciones();
  });
}

function renderOperaciones() {
  const tbody = document.getElementById("operaciones-tbody");
  if (!tbody) return;

  const filtroTipo = document.getElementById("op-filtro-tipo")?.value || "todos";
  const desde = document.getElementById("op-desde")?.value || "";
  const hasta = document.getElementById("op-hasta")?.value || "";

  const combinadas = [
    ...AppState.compras.map((c) => ({ ...c, tipoOp: "compra" })),
    ...AppState.ventas.map((v) => ({ ...v, tipoOp: "venta" }))
  ].filter((item) => {
    if (filtroTipo !== "todos" && item.tipoOp !== filtroTipo) return false;
    if (desde && item.fecha < desde) return false;
    if (hasta && item.fecha > hasta) return false;
    return true;
  });

  combinadas.sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));

  tbody.innerHTML = "";
  combinadas.forEach((item) => {
    const esVenta = item.tipoOp === "venta";
    const refTexto = esVenta ? `Orden ${item.ordenDespacho || "OD"}` : "Compra";
    const detalle = [];
    if (item.pesos && item.pesos.length > 0) {
      detalle.push(`${item.pesos.length} paños (${Number(item.kgTotales || 0).toFixed(2)} kg)`);
    } else if (Number(item.kgTotales || 0) > 0) {
      detalle.push(`${Number(item.kgTotales).toFixed(2)} kg`);
    }
    if (Number(item.unidades || 0) > 0) {
      detalle.push(`${item.unidades} und.`);
    }

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.fecha}</td>
      <td><span class="semaforo ${esVenta ? "semaforo-verde" : "semaforo-amarillo"}">${refTexto}</span></td>
      <td>${item.contraparteNombre}</td>
      <td>${item.productoNombre}</td>
      <td>${detalle.join(" · ") || "—"}</td>
      <td><strong>${fmtMoney(item.total)}</strong></td>
      <td>
        <button type="button" class="btn-secondary btn-reclamo-op">Reclamo</button>
        <button type="button" class="btn-danger-outline btn-del-op">Eliminar</button>
      </td>
    `;

    tr.querySelector(".btn-reclamo-op").addEventListener("click", () => {
      if (typeof abrirReclamoRapido === "function") {
        abrirReclamoRapido(item.tipoOp, item.id, `${refTexto} — ${item.contraparteNombre}`);
      }
    });

    tr.querySelector(".btn-del-op").addEventListener("click", async () => {
      if (confirm("¿Eliminar este registro de operación?")) {
        if (esVenta) {
          AppState.ventas = AppState.ventas.filter((x) => x.id !== item.id);
          saveState();
          renderTodo();
          await apiCall({ action: "eliminarVenta", id: item.id });
        } else {
          AppState.compras = AppState.compras.filter((x) => x.id !== item.id);
          saveState();
          renderTodo();
          await apiCall({ action: "eliminarCompra", id: item.id });
        }
        await sincronizarTodo();
      }
    });

    tbody.appendChild(tr);
  });
}

function initGastosEvents() {
  document.getElementById("form-gasto")?.addEventListener("submit", async (e) => {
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

    await apiCall({
      action: "registrarGasto",
      datos: {
        fecha_hora: fecha,
        categoria: "operativo",
        descripcion: concepto,
        moneda: "USD",
        monto_moneda: monto,
        tasa_cambio: 1
      }
    });
    await sincronizarTodo();
  });

  document.getElementById("btn-filtrar-gastos")?.addEventListener("click", renderBalanceYGastos);
  document.getElementById("btn-limpiar-filtro-gastos")?.addEventListener("click", () => {
    document.getElementById("gastos-desde").value = "";
    document.getElementById("gastos-hasta").value = "";
    renderBalanceYGastos();
  });
}

function renderBalanceYGastos() {
  const totalCompras = AppState.compras.reduce((a, b) => a + Number(b.total || 0), 0);
  const totalVentas = AppState.ventas.reduce((a, b) => a + Number(b.total || 0), 0);
  const totalGastos = AppState.gastos.reduce((a, b) => a + Number(b.monto || 0), 0);
  const totalReclamos = AppState.reclamos.reduce((a, b) => a + Number(b.monto || 0), 0);

  const balanceNeto = totalVentas - totalCompras - totalGastos - totalReclamos;

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = fmtMoney(val);
  };

  setTxt("kpi-ventas", totalVentas);
  setTxt("kpi-compras", totalCompras);
  setTxt("kpi-gastos", totalGastos + totalReclamos);
  setTxt("kpi-balance", balanceNeto);

  const mesActual = hoyISO().slice(0, 7);

  const mapProd = {};
  AppState.compras
    .filter((c) => (c.fecha || "").startsWith(mesActual))
    .forEach((c) => {
      mapProd[c.contraparteNombre] = (mapProd[c.contraparteNombre] || 0) + Number(c.total || 0);
    });

  const topProd = Object.entries(mapProd)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const ulProd = document.getElementById("top5-productores");
  if (ulProd) {
    ulProd.innerHTML =
      topProd.length > 0
        ? topProd.map(([nom, tot]) => `<li><strong>${nom}</strong> — ${fmtMoney(tot)}</li>`).join("")
        : `<li>Sin compras registradas este mes.</li>`;
  }

  const mapComp = {};
  AppState.ventas
    .filter((v) => (v.fecha || "").startsWith(mesActual))
    .forEach((v) => {
      mapComp[v.contraparteNombre] = (mapComp[v.contraparteNombre] || 0) + Number(v.total || 0);
    });

  const topComp = Object.entries(mapComp)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const ulComp = document.getElementById("top5-compradores");
  if (ulComp) {
    ulComp.innerHTML =
      topComp.length > 0
        ? topComp.map(([nom, tot]) => `<li><strong>${nom}</strong> — ${fmtMoney(tot)}</li>`).join("")
        : `<li>Sin órdenes de despacho este mes.</li>`;
  }

  const tbody = document.getElementById("gastos-tbody");
  if (!tbody) return;

  const desde = document.getElementById("gastos-desde")?.value || "";
  const hasta = document.getElementById("gastos-hasta")?.value || "";

  const listaGastos = AppState.gastos.filter((g) => {
    if (desde && g.fecha < desde) return false;
    if (hasta && g.fecha > hasta) return false;
    return true;
  });

  tbody.innerHTML = "";
  listaGastos.forEach((g) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${g.fecha}</td>
      <td>${g.concepto}</td>
      <td><strong>${fmtMoney(g.monto)}</strong></td>
      <td><button type="button" class="btn-danger-outline btn-del-gasto">Eliminar</button></td>
    `;
    tr.querySelector(".btn-del-gasto").addEventListener("click", async () => {
      if (confirm("¿Eliminar este gasto?")) {
        AppState.gastos = AppState.gastos.filter((x) => x.id !== g.id);
        saveState();
        renderTodo();
        await apiCall({ action: "eliminarGasto", id: g.id });
        await sincronizarTodo();
      }
    });
    tbody.appendChild(tr);
  });
}

function initPersonasEvents() {
  document.getElementById("form-persona")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nombre = document.getElementById("persona-nombre").value.trim();
    const rol = document.getElementById("persona-rol").value;
    const telefono = document.getElementById("persona-telefono").value.trim();
    const pin = document.getElementById("persona-pin").value.trim();

    if (!/^\d{4}$/.test(pin)) {
      alert("El PIN debe tener exactamente 4 dígitos numéricos.");
      return;
    }

    const rolSeguro = rol === "comprador" ? "comprador" : "productor";
    const nueva = {
      id: uid("per"),
      nombre,
      rol: rolSeguro,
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

    await apiCall({
      action: "guardarUsuario",
      datos: {
        nombre,
        rol: rolSeguro,
        telefono,
        pin,
        zona: AppState.gps.zona,
        lat: AppState.gps.lat,
        lng: AppState.gps.lng
      }
    });
    await sincronizarTodo();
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

    tr.querySelector(".btn-del-persona").addEventListener("click", async () => {
      if (confirm(`¿Eliminar a "${p.nombre}" del padrón?`)) {
        AppState.personas = AppState.personas.filter((x) => x.id !== p.id);
        saveState();
        renderTodo();
        await apiCall({ action: "eliminarUsuario", target_id: p.id });
        await sincronizarTodo();
      }
    });

    tbody.appendChild(tr);
  });
}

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

function initVehiculosEvents() {
  document.getElementById("form-vehiculo")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const placa = document.getElementById("veh-placa").value.trim().toUpperCase();
    const marcaModelo = document.getElementById("veh-marca-modelo").value.trim();
    const aseguradora = document.getElementById("veh-aseguradora").value.trim();
    const poliza = document.getElementById("veh-poliza").value.trim();
    const cobertura = document.getElementById("veh-cobertura").value;
    const vencimiento = document.getElementById("veh-vencimiento").value;
    const km = Number(document.getElementById("veh-km").value || 0);
    const mantenimiento = document.getElementById("veh-mantenimiento").value;

    const veh = {
      id: uid("veh"),
      placa,
      marcaModelo,
      aseguradora,
      poliza,
      cobertura,
      vencimiento,
      km,
      mantenimiento
    };
    AppState.vehiculos.unshift(veh);
    e.target.reset();
    saveState();
    renderVehiculos();

    await apiCall({
      action: "guardarVehiculo",
      datos: {
        alias: placa,
        tipo: marcaModelo,
        datos_unidad: marcaModelo,
        km_actual: km,
        aseguradora,
        numero_poliza: poliza,
        cobertura,
        vencimiento_poliza: vencimiento,
        ultimo_mantenimiento: mantenimiento
      }
    });
    await sincronizarTodo();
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
  initOperacionesEvents();
  initGastosEvents();
  initPersonasEvents();
  initProductosModal();
  initVehiculosEvents();
});
