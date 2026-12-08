function agregarNuevoTipoProductoUI() {
  const nuevo = prompt("Ingrese el nuevo tipo de producto (ej: Queso de Mano, Queso Palmita):");
  if (!nuevo) return;
  const limpio = nuevo.trim();
  if (!limpio) return;
  if (!AppState.tiposProducto.some((t) => t.toLowerCase() === limpio.toLowerCase())) {
    AppState.tiposProducto.push(limpio);
    saveState();
  }
  renderTodo();
}

function agregarNuevaUnidadMedidaUI(selectIdDestino) {
  const nueva = prompt("Ingrese el nuevo tipo de unidad (ej: Bandeja, Cesta, Paño, Piezas):");
  if (!nueva) return;
  const limpio = nueva.trim();
  if (!limpio) return;
  if (!AppState.unidadesMedida.some((u) => u.toLowerCase() === limpio.toLowerCase())) {
    AppState.unidadesMedida.push(limpio);
    saveState();
  }
  renderSelectsUnidades(selectIdDestino, limpio);
}

function renderSelectsUnidades(targetSelectId, valorSeleccionado) {
  ["cmp-unidad", "vta-unidad"].forEach((id) => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const prev = id === targetSelectId && valorSeleccionado ? valorSeleccionado : sel.value;
    sel.innerHTML = "";
    AppState.unidadesMedida.forEach((u) => {
      const opt = document.createElement("option");
      opt.value = u;
      opt.textContent = u;
      sel.appendChild(opt);
    });
    if (prev && Array.from(sel.options).some((o) => o.value === prev)) {
      sel.value = prev;
    }
  });
}

function renderChecklistProductosProveedor() {
  const box = document.getElementById("prov-productos-checklist");
  if (!box) return;
  box.innerHTML = "";

  AppState.tiposProducto.forEach((prod) => {
    const lbl = document.createElement("label");
    lbl.className = "check-pill";
    lbl.innerHTML = `<input type="checkbox" name="prov-prod-item" value="${prod}" /> <span>${prod}</span>`;
    box.appendChild(lbl);
  });
}

function initProveedoresEvents() {
  renderChecklistProductosProveedor();

  document.getElementById("btn-add-tipo-producto")?.addEventListener("click", agregarNuevoTipoProductoUI);

  document.getElementById("form-proveedor")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const tienda = document.getElementById("prov-tienda").value.trim();
    const telefono = document.getElementById("prov-telefono").value.trim();
    const seleccionados = Array.from(
      document.querySelectorAll('input[name="prov-prod-item"]:checked')
    ).map((cb) => cb.value);

    if (!tienda || !telefono) return;
    const productos = seleccionados.length > 0 ? seleccionados : [...AppState.tiposProducto];

    const prov = {
      id: uid("prv"),
      nombreTienda: tienda,
      telefono,
      productos,
      zona: AppState.gps.zona,
      lat: AppState.gps.lat,
      lng: AppState.gps.lng
    };

    AppState.proveedores.unshift(prov);
    e.target.reset();
    saveState();
    renderTodo();

    await apiCall({
      action: "guardarUsuario",
      datos: {
        nombre: tienda,
        rol: "productor",
        telefono,
        pin: CONFIG.MEDIDOR_PIN,
        zona: AppState.gps.zona,
        lat: AppState.gps.lat,
        lng: AppState.gps.lng,
        notas: JSON.stringify({ tipo: "proveedor", productos })
      }
    });
  });
}

function renderProveedores() {
  renderChecklistProductosProveedor();
  const tbody = document.getElementById("proveedores-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  AppState.proveedores.forEach((p) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${p.nombreTienda}</strong></td>
      <td>${p.telefono}</td>
      <td>${(p.productos || []).map((pr) => `<span class="semaforo semaforo-amarillo">${pr}</span>`).join(" ")}</td>
      <td><button type="button" class="btn-danger-outline btn-del-prov">Eliminar</button></td>
    `;
    tr.querySelector(".btn-del-prov").addEventListener("click", async () => {
      if (confirm(`¿Eliminar proveedor "${p.nombreTienda}"?`)) {
        AppState.proveedores = AppState.proveedores.filter((x) => x.id !== p.id);
        saveState();
        renderTodo();
        await apiCall({ action: "eliminarUsuario", target_id: p.id });
      }
    });
    tbody.appendChild(tr);
  });
}

function obtenerProductosDisponiblesParaCliente() {
  const setProds = new Set(AppState.tiposProducto);
  AppState.proveedores.forEach((p) => {
    (p.productos || []).forEach((pr) => setProds.add(pr));
  });
  AppState.compras.forEach((c) => {
    if (c.producto) setProds.add(c.producto);
  });
  return Array.from(setProds);
}

function renderChecklistProductosCliente() {
  const box = document.getElementById("cli-productos-checklist");
  if (!box) return;
  const disponibles = obtenerProductosDisponiblesParaCliente();
  box.innerHTML = "";

  disponibles.forEach((prod) => {
    const lbl = document.createElement("label");
    lbl.className = "check-pill";
    lbl.innerHTML = `<input type="checkbox" name="cli-prod-item" value="${prod}" /> <span>${prod}</span>`;
    box.appendChild(lbl);
  });
}

function initClientesEvents() {
  renderChecklistProductosCliente();

  document.getElementById("form-cliente")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nombreApellidos = document.getElementById("cli-nombre-completo").value.trim();
    const cedula = document.getElementById("cli-cedula").value.trim();
    const telefono = document.getElementById("cli-telefono").value.trim();
    const modalidad = document.getElementById("cli-modalidad-pedido").value;
    const seleccionados = Array.from(
      document.querySelectorAll('input[name="cli-prod-item"]:checked')
    ).map((cb) => cb.value);

    if (!nombreApellidos || !cedula || !telefono) return;

    const cli = {
      id: uid("cli"),
      nombreApellidos,
      cedula,
      telefono,
      ubicacion: getUbicacionTexto(),
      lat: AppState.gps.lat,
      lng: AppState.gps.lng,
      modalidadPedido: modalidad,
      productos: seleccionados.length > 0 ? seleccionados : obtenerProductosDisponiblesParaCliente()
    };

    AppState.clientes.unshift(cli);
    e.target.reset();
    saveState();
    renderTodo();

    await apiCall({
      action: "guardarUsuario",
      datos: {
        nombre: nombreApellidos,
        rol: "comprador",
        telefono,
        pin: CONFIG.MEDIDOR_PIN,
        zona: AppState.gps.zona,
        lat: AppState.gps.lat,
        lng: AppState.gps.lng,
        notas: JSON.stringify({
          tipo: "cliente",
          cedula,
          modalidadPedido: modalidad,
          productos: cli.productos
        })
      }
    });
  });
}

function renderClientes() {
  renderChecklistProductosCliente();
  const tbody = document.getElementById("clientes-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  AppState.clientes.forEach((c) => {
    const modLabel = c.modalidadPedido === "en_totales" ? "En totales" : "Por piezas";
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${c.nombreApellidos}</strong></td>
      <td>${c.cedula}<br><small>${c.telefono}</small></td>
      <td><small>${c.ubicacion || getUbicacionTexto()}</small></td>
      <td>
        <span class="semaforo semaforo-verde">${modLabel}</span><br>
        <small>${(c.productos || []).join(", ")}</small>
      </td>
      <td><button type="button" class="btn-danger-outline btn-del-cli">Eliminar</button></td>
    `;
    tr.querySelector(".btn-del-cli").addEventListener("click", async () => {
      if (confirm(`¿Eliminar cliente "${c.nombreApellidos}"?`)) {
        AppState.clientes = AppState.clientes.filter((x) => x.id !== c.id);
        saveState();
        renderTodo();
        await apiCall({ action: "eliminarUsuario", target_id: c.id });
      }
    });
    tbody.appendChild(tr);
  });
}

function calcularMetricasDeposito() {
  const porProducto = {};

  const asegurar = (prod) => {
    const key = String(prod || "Producto").trim();
    if (!porProducto[key]) {
      porProducto[key] = {
        producto: key,
        idsLote: [],
        cantidadComprada: 0,
        cantidadVendida: 0,
        unidadesDisponibles: 0,
        totalInvertidoUsd: 0,
        totalCostoUsd: 0,
        totalVentaNetaUsd: 0,
        mermaKg: 0,
        mermaUsd: 0,
        gananciaUsd: 0
      };
    }
    return porProducto[key];
  };

  AppState.compras.forEach((c) => {
    const item = asegurar(c.producto);
    const cant = Number(c.cantidad || 0);
    const precio = Number(c.precioCompraUsd || 0);
    const total = Number(c.totalUsd || cant * precio);

    if (c.id && !item.idsLote.includes(c.id)) {
      item.idsLote.push(c.id);
    }
    item.cantidadComprada += cant;
    item.totalInvertidoUsd += total;
  });

  AppState.ventas.forEach((v) => {
    const item = asegurar(v.producto);
    const kilosBrutos = Number(v.kilos || 0);
    const devKg = Number(v.devolucionKg || 0);
    const kilosNetos = Math.max(0, kilosBrutos - devKg);
    const precioVenta = Number(v.precioVentaUsd || 0);
    const totalVentaNeta =
      v.totalVentaNetoUsd !== undefined
        ? Number(v.totalVentaNetoUsd)
        : Number((kilosNetos * precioVenta).toFixed(2));

    item.cantidadVendida += kilosNetos;
    item.totalVentaNetaUsd += totalVentaNeta;
  });

  let totalInvertidoGlobal = 0;
  let totalCostoGlobal = 0;
  let totalMermaKgGlobal = 0;
  let totalMermaUsdGlobal = 0;
  let totalGananciaGlobal = 0;

  Object.values(porProducto).forEach((item) => {
    const costoUnitPromedio =
      item.cantidadComprada > 0 ? item.totalInvertidoUsd / item.cantidadComprada : 0;

    item.unidadesDisponibles = Number(
      Math.max(0, item.cantidadComprada - item.cantidadVendida).toFixed(2)
    );
    item.totalCostoUsd = Number((item.cantidadVendida * costoUnitPromedio).toFixed(2));

    // Merma: resta del peso del queso comprado vs. peso del queso vendido (cuando lo vendido es menor que lo comprado y ya hay salida)
    const difKg =
      item.cantidadComprada > item.cantidadVendida
        ? Number((item.cantidadComprada - item.cantidadVendida).toFixed(2))
        : 0;
    item.mermaKg = difKg;
    item.mermaUsd = Number((difKg * costoUnitPromedio).toFixed(2));

    // Ganancia ($): venta neta - costo de lo vendido - gastos operativos
    item.gananciaUsd = Number((item.totalVentaNetaUsd - item.totalCostoUsd).toFixed(2));

    totalInvertidoGlobal += item.totalInvertidoUsd;
    totalCostoGlobal += item.totalCostoUsd;
    totalMermaKgGlobal += item.mermaKg;
    totalMermaUsdGlobal += item.mermaUsd;
    totalGananciaGlobal += item.gananciaUsd;
  });

  const gastosTotales = AppState.gastos.reduce((a, b) => a + Number(b.monto || 0), 0);
  const gananciaNetaFinal = Number((totalGananciaGlobal - gastosTotales).toFixed(2));

  return {
    filas: Object.values(porProducto),
    totalInvertidoGlobal: Number(totalInvertidoGlobal.toFixed(2)),
    totalCostoGlobal: Number(totalCostoGlobal.toFixed(2)),
    totalMermaKgGlobal: Number(totalMermaKgGlobal.toFixed(2)),
    totalMermaUsdGlobal: Number(totalMermaUsdGlobal.toFixed(2)),
    gananciaNetaFinal
  };
}

function renderDeposito() {
  const met = calcularMetricasDeposito();

  const setTxt = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };

  setTxt("dep-total-invertido", fmtUSD(met.totalInvertidoGlobal));
  setTxt("dep-total-costo", fmtUSD(met.totalCostoGlobal));
  setTxt("dep-merma-usd", fmtUSD(met.totalMermaUsdGlobal));
  setTxt(
    "dep-merma-kg",
    `${fmtMoney(met.totalMermaKgGlobal)} kg (Comprado vs Vendido)`
  );
  setTxt("dep-ganancia-usd", fmtUSD(met.gananciaNetaFinal));

  const tbody = document.getElementById("deposito-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  met.filas.forEach((f) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${f.producto}</strong><br><small>IDs: ${f.idsLote.join(", ") || "—"}</small></td>
      <td>
        <strong>${fmtMoney(f.unidadesDisponibles)}</strong> disponibles<br>
        <small>Comp: ${fmtMoney(f.cantidadComprada)} · Vend: ${fmtMoney(f.cantidadVendida)}</small>
      </td>
      <td>${fmtUSD(f.totalInvertidoUsd)}</td>
      <td>${fmtUSD(f.totalCostoUsd)}</td>
      <td><span class="semaforo semaforo-rojo">${fmtMoney(f.mermaKg)} kg · ${fmtUSD(f.mermaUsd)}</span></td>
      <td><strong class="semaforo ${f.gananciaUsd >= 0 ? "semaforo-verde" : "semaforo-rojo"}">${fmtUSD(f.gananciaUsd)}</strong></td>
    `;
    tbody.appendChild(tr);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initProveedoresEvents();
  initClientesEvents();
});
