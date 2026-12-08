function renderCheckboxesUnidadesModal() {
  const boxCompra = document.getElementById("merc-unidades-compra-box");
  const boxVenta = document.getElementById("merc-unidades-venta-box");

  if (boxCompra) {
    const prevChecked = new Set(
      Array.from(boxCompra.querySelectorAll('input[type="checkbox"]:checked')).map((el) => el.value)
    );
    boxCompra.innerHTML = "";
    AppState.unidadesCompraCatalogo.forEach((u, idx) => {
      const checked = prevChecked.size > 0 ? prevChecked.has(u) : idx === 0;
      const lbl = document.createElement("label");
      lbl.className = "check-pill";
      lbl.innerHTML = `<input type="checkbox" name="merc-u-compra" value="${u}" ${checked ? "checked" : ""} /> <span>${u}</span>`;
      boxCompra.appendChild(lbl);
    });
  }

  if (boxVenta) {
    const prevChecked = new Set(
      Array.from(boxVenta.querySelectorAll('input[type="checkbox"]:checked')).map((el) => el.value)
    );
    boxVenta.innerHTML = "";
    AppState.unidadesVentaCatalogo.forEach((u, idx) => {
      const checked = prevChecked.size > 0 ? prevChecked.has(u) : idx === 0 || u === "kg detallados";
      const lbl = document.createElement("label");
      lbl.className = "check-pill";
      lbl.innerHTML = `<input type="checkbox" name="merc-u-venta" value="${u}" ${checked ? "checked" : ""} /> <span>${u}</span>`;
      boxVenta.appendChild(lbl);
    });
  }
}

function abrirModalNuevoRubro() {
  const modal = document.getElementById("modal-mercancia");
  const form = document.getElementById("form-modal-mercancia");
  if (form) form.reset();
  const chkDet = document.getElementById("merc-permite-detallado");
  if (chkDet) chkDet.checked = true;
  renderCheckboxesUnidadesModal();
  modal?.classList.remove("hidden");
  document.getElementById("merc-nombre")?.focus();
}

function initMercanciaEvents() {
  document.getElementById("btn-abrir-modal-mercancia")?.addEventListener("click", abrirModalNuevoRubro);
  document.getElementById("btn-close-modal-mercancia")?.addEventListener("click", () => {
    document.getElementById("modal-mercancia")?.classList.add("hidden");
  });

  document.getElementById("btn-modal-add-unidad-compra")?.addEventListener("click", () => {
    const nueva = prompt("Nueva unidad para Compra (ej: Caja, Saco, Paño, Piezas):");
    if (!nueva) return;
    const limpio = nueva.trim();
    if (!limpio) return;
    if (!AppState.unidadesCompraCatalogo.some((u) => u.toLowerCase() === limpio.toLowerCase())) {
      AppState.unidadesCompraCatalogo.push(limpio);
      saveState();
    }
    renderCheckboxesUnidadesModal();
  });

  document.getElementById("btn-modal-add-unidad-venta")?.addEventListener("click", () => {
    const nueva = prompt("Nueva unidad para Venta (ej: Cartón, Unidades, kg detallados, Paño):");
    if (!nueva) return;
    const limpio = nueva.trim();
    if (!limpio) return;
    if (!AppState.unidadesVentaCatalogo.some((u) => u.toLowerCase() === limpio.toLowerCase())) {
      AppState.unidadesVentaCatalogo.push(limpio);
      saveState();
    }
    renderCheckboxesUnidadesModal();
  });

  document.getElementById("form-modal-mercancia")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const nombre = (document.getElementById("merc-nombre")?.value || "").trim();
    if (!nombre) return;

    const unidadesCompra = Array.from(
      document.querySelectorAll('input[name="merc-u-compra"]:checked')
    ).map((cb) => cb.value);

    const unidadesVenta = Array.from(
      document.querySelectorAll('input[name="merc-u-venta"]:checked')
    ).map((cb) => cb.value);

    const permiteDetallado = Boolean(document.getElementById("merc-permite-detallado")?.checked);

    const finalCompra = unidadesCompra.length > 0 ? unidadesCompra : [AppState.unidadesCompraCatalogo[0]];
    const finalVenta = unidadesVenta.length > 0 ? unidadesVenta : [AppState.unidadesVentaCatalogo[0]];

    if (permiteDetallado && !finalVenta.includes("kg detallados")) {
      finalVenta.push("kg detallados");
    }

    const existente = AppState.catalogoMercancia.find(
      (r) => r.nombre.toLowerCase() === nombre.toLowerCase()
    );

    if (existente) {
      existente.unidadesCompra = finalCompra;
      existente.unidadesVenta = finalVenta;
      existente.permiteDetallado = permiteDetallado;
    } else {
      AppState.catalogoMercancia.push({
        id: uid("rub"),
        nombre,
        unidadesCompra: finalCompra,
        unidadesVenta: finalVenta,
        permiteDetallado
      });
    }

    document.getElementById("modal-mercancia")?.classList.add("hidden");
    saveState();
    renderTodo();
  });
}

function renderMercancia() {
  const tbody = document.getElementById("mercancia-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  AppState.catalogoMercancia.forEach((rub) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${rub.nombre}</strong></td>
      <td>${(rub.unidadesCompra || []).map((u) => `<span class="semaforo semaforo-amarillo">${u}</span>`).join(" ")}</td>
      <td>${(rub.unidadesVenta || []).map((u) => `<span class="semaforo semaforo-verde">${u}</span>`).join(" ")}</td>
      <td>${rub.permiteDetallado ? "Sí (Paños + kg / kg detallados)" : "Por unidad exacta"}</td>
      <td><button type="button" class="btn-danger-outline btn-del-rubro">Eliminar</button></td>
    `;
    tr.querySelector(".btn-del-rubro").addEventListener("click", () => {
      if (AppState.catalogoMercancia.length <= 1) {
        alert("Debe existir al menos un rubro en el catálogo.");
        return;
      }
      if (confirm(`¿Eliminar el rubro "${rub.nombre}" del catálogo?`)) {
        AppState.catalogoMercancia = AppState.catalogoMercancia.filter((x) => x.id !== rub.id);
        saveState();
        renderTodo();
      }
    });
    tbody.appendChild(tr);
  });
}

function renderChecklistProductosProveedor() {
  const box = document.getElementById("prov-productos-checklist");
  if (!box) return;
  const prevChecked = new Set(
    Array.from(box.querySelectorAll('input[type="checkbox"]:checked')).map((el) => el.value)
  );
  box.innerHTML = "";

  getNombresRubrosMercancia().forEach((prod) => {
    const lbl = document.createElement("label");
    lbl.className = "check-pill";
    lbl.innerHTML = `<input type="checkbox" name="prov-prod-item" value="${prod}" ${prevChecked.has(prod) ? "checked" : ""} /> <span>${prod}</span>`;
    box.appendChild(lbl);
  });
}

function initProveedoresEvents() {
  renderChecklistProductosProveedor();

  document.getElementById("btn-add-tipo-producto")?.addEventListener("click", abrirModalNuevoRubro);

  document.getElementById("form-proveedor")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const tienda = document.getElementById("prov-tienda").value.trim();
    const telefono = document.getElementById("prov-telefono").value.trim();
    const seleccionados = Array.from(
      document.querySelectorAll('input[name="prov-prod-item"]:checked')
    ).map((cb) => cb.value);

    if (!tienda || !telefono) return;
    const productos = seleccionados.length > 0 ? seleccionados : getNombresRubrosMercancia();

    const prov = {
      id: uid("prv"),
      nombreTienda: tienda,
      telefono,
      productos,
      lat: AppState.coords?.lat,
      lng: AppState.coords?.lng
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
        lat: AppState.coords?.lat,
        lng: AppState.coords?.lng,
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
  const setProds = new Set(getNombresRubrosMercancia());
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
  const prevChecked = new Set(
    Array.from(box.querySelectorAll('input[type="checkbox"]:checked')).map((el) => el.value)
  );
  const disponibles = obtenerProductosDisponiblesParaCliente();
  box.innerHTML = "";

  disponibles.forEach((prod) => {
    const lbl = document.createElement("label");
    lbl.className = "check-pill";
    lbl.innerHTML = `<input type="checkbox" name="cli-prod-item" value="${prod}" ${prevChecked.has(prod) ? "checked" : ""} /> <span>${prod}</span>`;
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
    const ubicacion = (document.getElementById("cli-ubicacion")?.value || "").trim();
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
      ubicacion,
      lat: AppState.coords?.lat,
      lng: AppState.coords?.lng,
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
        zona: ubicacion,
        lat: AppState.coords?.lat,
        lng: AppState.coords?.lng,
        notas: JSON.stringify({
          tipo: "cliente",
          cedula,
          ubicacion,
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
      <td><small>${c.ubicacion || "—"}</small></td>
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
        unidadesCompradas: 0,
        pesoCompradoKg: 0,
        pesoVendidoKg: 0,
        pesoDisponibleKg: 0,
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
    const kgTot = Number(c.kgTotales || cant);
    const total = Number(c.totalUsd || 0);

    if (c.id && !item.idsLote.includes(c.id)) {
      item.idsLote.push(c.id);
    }
    item.unidadesCompradas += cant;
    item.pesoCompradoKg += kgTot;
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

    item.pesoVendidoKg += kilosNetos;
    item.totalVentaNetaUsd += totalVentaNeta;
  });

  let totalInvertidoGlobal = 0;
  let totalCostoGlobal = 0;
  let totalMermaKgGlobal = 0;
  let totalMermaUsdGlobal = 0;
  let totalGananciaGlobal = 0;

  Object.values(porProducto).forEach((item) => {
    const costoPorKg =
      item.pesoCompradoKg > 0 ? item.totalInvertidoUsd / item.pesoCompradoKg : 0;

    item.pesoDisponibleKg = Number(
      Math.max(0, item.pesoCompradoKg - item.pesoVendidoKg).toFixed(2)
    );
    item.totalCostoUsd = Number((item.pesoVendidoKg * costoPorKg).toFixed(2));

    const difKg =
      item.pesoCompradoKg > item.pesoVendidoKg
        ? Number((item.pesoCompradoKg - item.pesoVendidoKg).toFixed(2))
        : 0;
    item.mermaKg = difKg;
    item.mermaUsd = Number((difKg * costoPorKg).toFixed(2));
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
        <strong>${fmtMoney(f.pesoDisponibleKg)} kg</strong> disponibles<br>
        <small>Unid. comp: ${fmtMoney(f.unidadesCompradas)} · Comp: ${fmtMoney(f.pesoCompradoKg)} kg · Vend: ${fmtMoney(f.pesoVendidoKg)} kg</small>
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
  initMercanciaEvents();
  initProveedoresEvents();
  initClientesEvents();
});
