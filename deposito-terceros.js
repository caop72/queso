let rubroEditandoId = null;
let proveedorEditandoId = null;
let clienteEditandoId = null;

function renderCheckboxesUnidadesModal(seleccionCompra = null, seleccionVenta = null) {
  const boxCompra = document.getElementById("merc-unidades-compra-box");
  const boxVenta = document.getElementById("merc-unidades-venta-box");

  if (boxCompra) {
    const prevChecked =
      seleccionCompra !== null
        ? new Set(seleccionCompra)
        : new Set(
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
    const prevChecked =
      seleccionVenta !== null
        ? new Set(seleccionVenta)
        : new Set(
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
  rubroEditandoId = null;
  const modal = document.getElementById("modal-mercancia");
  const form = document.getElementById("form-modal-mercancia");
  const titulo = document.getElementById("modal-mercancia-title");
  if (titulo) titulo.textContent = "Configurar Nuevo Rubro de Mercancía";
  if (form) form.reset();

  const chkDet = document.getElementById("merc-permite-detallado");
  if (chkDet) chkDet.checked = true;

  renderCheckboxesUnidadesModal([], []);
  modal?.classList.remove("hidden");
  document.getElementById("merc-nombre")?.focus();
}

function abrirModalEditarRubro(rubId) {
  const rub = AppState.catalogoMercancia.find((r) => r.id === rubId);
  if (!rub) return;

  rubroEditandoId = rub.id;
  const modal = document.getElementById("modal-mercancia");
  const titulo = document.getElementById("modal-mercancia-title");
  const nombreInput = document.getElementById("merc-nombre");
  const chkDet = document.getElementById("merc-permite-detallado");

  if (titulo) titulo.textContent = `Modificar Rubro: ${rub.nombre}`;
  if (nombreInput) nombreInput.value = rub.nombre || "";
  if (chkDet) chkDet.checked = Boolean(rub.permiteDetallado);

  renderCheckboxesUnidadesModal(rub.unidadesCompra || [], rub.unidadesVenta || []);
  modal?.classList.remove("hidden");
  nombreInput?.focus();
}

function propagarNombreRubroActualizado(nombreAnterior, nombreNuevo) {
  if (!nombreAnterior || !nombreNuevo || nombreAnterior === nombreNuevo) return;

  AppState.proveedores.forEach((p) => {
    if (Array.isArray(p.productos)) {
      p.productos = p.productos.map((pr) => (pr === nombreAnterior ? nombreNuevo : pr));
    }
  });

  AppState.clientes.forEach((c) => {
    if (Array.isArray(c.productos)) {
      c.productos = c.productos.map((pr) => (pr === nombreAnterior ? nombreNuevo : pr));
    }
  });

  AppState.compras.forEach((c) => {
    if (c.producto === nombreAnterior) c.producto = nombreNuevo;
  });

  AppState.ventas.forEach((v) => {
    if (v.producto === nombreAnterior) v.producto = nombreNuevo;
  });
}

function initMercanciaEvents() {
  document.getElementById("btn-abrir-modal-mercancia")?.addEventListener("click", abrirModalNuevoRubro);
  document.getElementById("btn-close-modal-mercancia")?.addEventListener("click", () => {
    rubroEditandoId = null;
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
    const actuales = Array.from(document.querySelectorAll('input[name="merc-u-compra"]:checked')).map((cb) => cb.value);
    actuales.push(limpio);
    renderCheckboxesUnidadesModal(actuales, null);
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
    const actuales = Array.from(document.querySelectorAll('input[name="merc-u-venta"]:checked')).map((cb) => cb.value);
    actuales.push(limpio);
    renderCheckboxesUnidadesModal(null, actuales);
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

    const objetivo = rubroEditandoId
      ? AppState.catalogoMercancia.find((r) => r.id === rubroEditandoId)
      : AppState.catalogoMercancia.find((r) => r.nombre.toLowerCase() === nombre.toLowerCase());

    if (objetivo) {
      const nombreAnterior = objetivo.nombre;
      objetivo.nombre = nombre;
      objetivo.unidadesCompra = finalCompra;
      objetivo.unidadesVenta = finalVenta;
      objetivo.permiteDetallado = permiteDetallado;
      objetivo.actualizado_en = new Date().toISOString();
      propagarNombreRubroActualizado(nombreAnterior, nombre);
    } else {
      AppState.catalogoMercancia.push({
        id: uid("rub"),
        nombre,
        unidadesCompra: finalCompra,
        unidadesVenta: finalVenta,
        permiteDetallado,
        actualizado_en: new Date().toISOString()
      });
    }

    rubroEditandoId = null;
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
      <td style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn-secondary btn-edit-rubro">Editar</button>
        <button type="button" class="btn-danger-outline btn-del-rubro">Eliminar</button>
      </td>
    `;

    tr.querySelector(".btn-edit-rubro").addEventListener("click", () => abrirModalEditarRubro(rub.id));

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

function renderChecklistProductosProveedor(seleccionados = null) {
  const box = document.getElementById("prov-productos-checklist");
  if (!box) return;
  const prevChecked =
    seleccionados !== null
      ? new Set(seleccionados)
      : new Set(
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

function setModoEdicionProveedor(prov) {
  const form = document.getElementById("form-proveedor");
  const submitBtn = form?.querySelector('button[type="submit"]');
  let cancelBtn = document.getElementById("btn-cancel-edit-prov");

  if (!prov) {
    proveedorEditandoId = null;
    if (submitBtn) submitBtn.textContent = "Guardar Proveedor";
    cancelBtn?.remove();
    return;
  }

  proveedorEditandoId = prov.id;
  document.getElementById("prov-tienda").value = prov.nombreTienda || "";
  document.getElementById("prov-telefono").value = prov.telefono || "";
  renderChecklistProductosProveedor(prov.productos || []);

  if (submitBtn) {
    submitBtn.textContent = "Actualizar Proveedor";
    if (!cancelBtn && submitBtn.parentElement) {
      cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.id = "btn-cancel-edit-prov";
      cancelBtn.className = "btn-ghost";
      cancelBtn.style.marginLeft = "8px";
      cancelBtn.textContent = "Cancelar Edición";
      cancelBtn.addEventListener("click", () => {
        form.reset();
        setModoEdicionProveedor(null);
        renderChecklistProductosProveedor([]);
      });
      submitBtn.parentElement.appendChild(cancelBtn);
    }
  }
  document.getElementById("prov-tienda")?.focus();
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

    if (proveedorEditandoId) {
      const idx = AppState.proveedores.findIndex((p) => p.id === proveedorEditandoId);
      if (idx !== -1) {
        AppState.proveedores[idx] = {
          ...AppState.proveedores[idx],
          nombreTienda: tienda,
          telefono,
          productos
        };
        AppState.compras.forEach((c) => {
          if (c.proveedorId === proveedorEditandoId) c.proveedorNombre = tienda;
        });
      }
      e.target.reset();
      setModoEdicionProveedor(null);
      saveState();
      renderTodo();
      return;
    }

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
  if (!proveedorEditandoId) renderChecklistProductosProveedor();
  const tbody = document.getElementById("proveedores-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  AppState.proveedores.forEach((p) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${p.nombreTienda}</strong></td>
      <td>${p.telefono}</td>
      <td>${(p.productos || []).map((pr) => `<span class="semaforo semaforo-amarillo">${pr}</span>`).join(" ")}</td>
      <td style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn-secondary btn-edit-prov">Editar</button>
        <button type="button" class="btn-danger-outline btn-del-prov">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-edit-prov").addEventListener("click", () => setModoEdicionProveedor(p));
    tr.querySelector(".btn-del-prov").addEventListener("click", async () => {
      if (confirm(`¿Eliminar proveedor "${p.nombreTienda}"?`)) {
        if (proveedorEditandoId === p.id) setModoEdicionProveedor(null);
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

function renderChecklistProductosCliente(seleccionados = null) {
  const box = document.getElementById("cli-productos-checklist");
  if (!box) return;
  const prevChecked =
    seleccionados !== null
      ? new Set(seleccionados)
      : new Set(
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

function setModoEdicionCliente(cli) {
  const form = document.getElementById("form-cliente");
  const submitBtn = form?.querySelector('button[type="submit"]');
  let cancelBtn = document.getElementById("btn-cancel-edit-cli");

  if (!cli) {
    clienteEditandoId = null;
    if (submitBtn) submitBtn.textContent = "Guardar Cliente";
    cancelBtn?.remove();
    return;
  }

  clienteEditandoId = cli.id;
  document.getElementById("cli-nombre-completo").value = cli.nombreApellidos || "";
  document.getElementById("cli-cedula").value = cli.cedula || "";
  document.getElementById("cli-telefono").value = cli.telefono || "";
  if (document.getElementById("cli-ubicacion")) {
    document.getElementById("cli-ubicacion").value = cli.ubicacion || "";
  }
  if (document.getElementById("cli-modalidad-pedido")) {
    document.getElementById("cli-modalidad-pedido").value = cli.modalidadPedido || "por_piezas";
  }
  renderChecklistProductosCliente(cli.productos || []);

  if (submitBtn) {
    submitBtn.textContent = "Actualizar Cliente";
    if (!cancelBtn && submitBtn.parentElement) {
      cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.id = "btn-cancel-edit-cli";
      cancelBtn.className = "btn-ghost";
      cancelBtn.style.marginLeft = "8px";
      cancelBtn.textContent = "Cancelar Edición";
      cancelBtn.addEventListener("click", () => {
        form.reset();
        setModoEdicionCliente(null);
        renderChecklistProductosCliente([]);
      });
      submitBtn.parentElement.appendChild(cancelBtn);
    }
  }
  document.getElementById("cli-nombre-completo")?.focus();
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
    const productosFinal = seleccionados.length > 0 ? seleccionados : obtenerProductosDisponiblesParaCliente();

    if (clienteEditandoId) {
      const idx = AppState.clientes.findIndex((c) => c.id === clienteEditandoId);
      if (idx !== -1) {
        AppState.clientes[idx] = {
          ...AppState.clientes[idx],
          nombreApellidos,
          cedula,
          telefono,
          ubicacion,
          modalidadPedido: modalidad,
          productos: productosFinal
        };
        AppState.ventas.forEach((v) => {
          if (v.clienteId === clienteEditandoId) v.clienteNombre = nombreApellidos;
        });
      }
      e.target.reset();
      setModoEdicionCliente(null);
      saveState();
      renderTodo();
      return;
    }

    const cli = {
      id: uid("cli"),
      nombreApellidos,
      cedula,
      telefono,
      ubicacion,
      lat: AppState.coords?.lat,
      lng: AppState.coords?.lng,
      modalidadPedido: modalidad,
      productos: productosFinal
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
  if (!clienteEditandoId) renderChecklistProductosCliente();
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
      <td style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn-secondary btn-edit-cli">Editar</button>
        <button type="button" class="btn-danger-outline btn-del-cli">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-edit-cli").addEventListener("click", () => setModoEdicionCliente(c));
    tr.querySelector(".btn-del-cli").addEventListener("click", async () => {
      if (confirm(`¿Eliminar cliente "${c.nombreApellidos}"?`)) {
        if (clienteEditandoId === c.id) setModoEdicionCliente(null);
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
