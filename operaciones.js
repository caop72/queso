let compraEditandoId = null;
let ventaEditandoId = null;
let gastoEditandoId = null;
let vehiculoEditandoId = null;

// ============================================================================
// REGISTRO HACIA SHEETS, RUBROS COMPARTIDOS Y ESPEJO DE UNIDADES (COMPRA/VENTA)
// ============================================================================
async function enviarASheetsSeguro(payload) {
  if (!payload || typeof payload !== "object") return null;
  if (typeof apiCall === "function") {
    try {
      return await apiCall(payload);
    } catch (err) {
      console.warn("[La Quesera] Aviso al enviar a Sheets:", err);
      return null;
    }
  }
  const endpoint =
    window.CONFIG?.SHEETS_API_URL ||
    window.CONFIG?.API_URL ||
    window.CONFIG?.WEB_APP_URL ||
    "";
  if (!endpoint) return null;
  try {
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    return resp.ok ? await resp.json().catch(() => null) : null;
  } catch (err) {
    console.warn("[La Quesera] Error de red al registrar en Sheets:", err);
    return null;
  }
}

function asegurarCatalogosUnidadesEspejo() {
  const st = typeof AppState !== "undefined" ? AppState : (window.AppState || window.state);
  if (!st) return null;

  if (!Array.isArray(st.unidadesCompraCatalogo)) st.unidadesCompraCatalogo = [];
  if (!Array.isArray(st.unidadesVentaCatalogo)) st.unidadesVentaCatalogo = [];
  if (!Array.isArray(st.catalogoMercancia)) st.catalogoMercancia = [];
  if (!Array.isArray(st.inventario)) st.inventario = [];
  if (!Array.isArray(st.mercancia)) st.mercancia = [];

  st.unidadesCompraCatalogo.forEach((u) => {
    const limpia = String(u || "").trim();
    if (limpia && !st.unidadesVentaCatalogo.some((v) => String(v).toLowerCase() === limpia.toLowerCase())) {
      st.unidadesVentaCatalogo.push(limpia);
    }
  });

  st.unidadesVentaCatalogo.forEach((u) => {
    const limpia = String(u || "").trim();
    if (limpia && !st.unidadesCompraCatalogo.some((c) => String(c).toLowerCase() === limpia.toLowerCase())) {
      st.unidadesCompraCatalogo.push(limpia);
    }
  });

  return st;
}

async function registrarRubroYRefrescar(rubroNuevo, origen = "mercancia") {
  const st = asegurarCatalogosUnidadesEspejo();
  if (!st || !rubroNuevo) return null;

  const nombre = String(
    rubroNuevo.nombre || rubroNuevo.producto || rubroNuevo.rubro || ""
  ).trim();
  if (!nombre) return null;

  const clave = nombre.toLowerCase();
  const baseUnidades = Array.from(
    new Set([
      ...(st.unidadesCompraCatalogo || []),
      ...(st.unidadesVentaCatalogo || []),
      "Saco",
      "Guacal",
      "Paño",
      "Kg"
    ].filter(Boolean))
  );

  const unidadesCompra =
    Array.isArray(rubroNuevo.unidadesCompra) && rubroNuevo.unidadesCompra.length > 0
      ? [...rubroNuevo.unidadesCompra]
      : baseUnidades;

  const unidadesVenta =
    Array.isArray(rubroNuevo.unidadesVenta) && rubroNuevo.unidadesVenta.length > 0
      ? [...rubroNuevo.unidadesVenta]
      : baseUnidades;

  const itemNormalizado = {
    id: rubroNuevo.id || (typeof uid === "function" ? uid("mrc") : `mrc-${Date.now()}`),
    nombre,
    unidadesCompra,
    unidadesVenta,
    permiteDetallado: Boolean(rubroNuevo.permiteDetallado),
    actualizado_en: typeof ahoraISO === "function" ? ahoraISO() : new Date().toISOString()
  };

  [st.catalogoMercancia, st.inventario, st.mercancia].forEach((lista) => {
    const idx = lista.findIndex(
      (x) => String(x?.nombre || x?.producto || x?.rubro || "").trim().toLowerCase() === clave
    );
    if (idx === -1) {
      lista.push({ ...itemNormalizado });
    } else {
      lista[idx] = { ...lista[idx], ...itemNormalizado };
    }
  });

  if (typeof saveState === "function") saveState();
  if (typeof pintarMercanciaEnTabla === "function") {
    pintarMercanciaEnTabla();
  } else if (typeof renderInventario === "function") {
    renderInventario();
  }
  if (typeof renderSelectProductosCompra === "function") renderSelectProductosCompra(nombre);
  if (typeof renderSelectProductosVenta === "function") renderSelectProductosVenta(nombre);

  await enviarASheetsSeguro({
    action: "guardarRubro",
    accion: "guardarRubro",
    hoja: "MERCANCIA",
    datos: {
      id: itemNormalizado.id,
      nombre: itemNormalizado.nombre,
      unidadesCompra: itemNormalizado.unidadesCompra.join(", "),
      unidadesVenta: itemNormalizado.unidadesVenta.join(", "),
      permiteDetallado: itemNormalizado.permiteDetallado,
      actualizado_en: itemNormalizado.actualizado_en,
      origen
    }
  });

  return itemNormalizado;
}

async function sincronizarUnidadEnAmbosLados(unidadNueva, unidadAnterior = null, nombreRubroActual = null) {
  const st = asegurarCatalogosUnidadesEspejo();
  if (!st) return;

  const nuevaLimpia = String(unidadNueva || "").trim();
  const anteriorLimpia = unidadAnterior ? String(unidadAnterior).trim() : null;

  const aplicarEnArreglo = (arr) => {
    if (!Array.isArray(arr)) return;
    if (anteriorLimpia) {
      const idxAnt = arr.findIndex((x) => String(x).toLowerCase() === anteriorLimpia.toLowerCase());
      if (idxAnt !== -1) {
        if (nuevaLimpia) {
          arr[idxAnt] = nuevaLimpia;
        } else {
          arr.splice(idxAnt, 1);
        }
      }
    }
    if (nuevaLimpia && !arr.some((x) => String(x).toLowerCase() === nuevaLimpia.toLowerCase())) {
      arr.push(nuevaLimpia);
    }
    const vistos = new Set();
    for (let i = arr.length - 1; i >= 0; i--) {
      const k = String(arr[i] || "").trim().toLowerCase();
      if (!k || vistos.has(k)) {
        arr.splice(i, 1);
      } else {
        vistos.add(k);
      }
    }
  };

  aplicarEnArreglo(st.unidadesCompraCatalogo);
  aplicarEnArreglo(st.unidadesVentaCatalogo);

  const rubrosAfectados = nombreRubroActual
    ? st.catalogoMercancia.filter(
        (r) => String(r?.nombre || "").trim().toLowerCase() === String(nombreRubroActual).trim().toLowerCase()
      )
    : st.catalogoMercancia;

  rubrosAfectados.forEach((rubro) => {
    rubro.unidadesCompra = Array.isArray(rubro.unidadesCompra) ? [...rubro.unidadesCompra] : [];
    rubro.unidadesVenta = Array.isArray(rubro.unidadesVenta) ? [...rubro.unidadesVenta] : [];
    aplicarEnArreglo(rubro.unidadesCompra);
    aplicarEnArreglo(rubro.unidadesVenta);
    rubro.actualizado_en = typeof ahoraISO === "function" ? ahoraISO() : new Date().toISOString();
  });

  if (typeof saveState === "function") saveState();
  if (typeof renderSelectUnidadesCompra === "function") {
    renderSelectUnidadesCompra(nuevaLimpia || null);
  }
  if (typeof renderSelectUnidadesVenta === "function") {
    renderSelectUnidadesVenta(nuevaLimpia || null);
  }
  renderGestorUnidadesEspejo();

  await enviarASheetsSeguro({
    action: "sincronizarUnidad",
    accion: "sincronizarUnidad",
    datos: {
      unidadNueva: nuevaLimpia,
      unidadAnterior: anteriorLimpia || "",
      rubro: nombreRubroActual || "",
      unidadesCompra: [...st.unidadesCompraCatalogo],
      unidadesVenta: [...st.unidadesVentaCatalogo],
      actualizado_en: typeof ahoraISO === "function" ? ahoraISO() : new Date().toISOString()
    }
  });
}

function editarUnidadEnAmbosLados(unidadActual) {
  const limpiaActual = String(unidadActual || "").trim();
  if (!limpiaActual) return;
  const nuevoNombre = prompt(`Editar modalidad "${limpiaActual}" (aplica a Compra y Venta):`, limpiaActual);
  if (nuevoNombre === null) return;
  const nuevoLimpio = nuevoNombre.trim();
  if (!nuevoLimpio) return;
  sincronizarUnidadEnAmbosLados(nuevoLimpio, limpiaActual);
}

function eliminarUnidadEnAmbosLados(unidadObjetivo) {
  const limpia = String(unidadObjetivo || "").trim();
  if (!limpia) return;
  if (!confirm(`¿Eliminar la modalidad "${limpia}" de Compra y Venta?`)) return;
  sincronizarUnidadEnAmbosLados("", limpia);
}

function renderGestorUnidadesEspejo() {
  const st = asegurarCatalogosUnidadesEspejo();
  if (!st) return;

  const listaUnidades = Array.from(
    new Set([...(st.unidadesCompraCatalogo || []), ...(st.unidadesVentaCatalogo || [])])
  );

  const contenedores = [
    document.getElementById("lista-modalidades-unidades"),
    document.getElementById("cmp-unidades-chips"),
    document.getElementById("vta-unidades-chips")
  ].filter(Boolean);

  contenedores.forEach((cont) => {
    cont.innerHTML = "";
    listaUnidades.forEach((unidad) => {
      const chip = document.createElement("span");
      chip.className = "chip-unidad-espejo";
      chip.style.cssText =
        "display:inline-flex;align-items:center;gap:6px;padding:4px 8px;margin:2px;border-radius:999px;background:#f1f5f9;border:1px solid #cbd5e1;font-size:12px;";

      const txt = document.createElement("span");
      txt.textContent = unidad;

      const btnEditar = document.createElement("button");
      btnEditar.type = "button";
      btnEditar.title = `Editar ${unidad}`;
      btnEditar.textContent = "✎";
      btnEditar.style.cssText =
        "border:none;background:transparent;cursor:pointer;padding:0 2px;font-size:12px;";
      btnEditar.addEventListener("click", () => editarUnidadEnAmbosLados(unidad));

      const btnEliminar = document.createElement("button");
      btnEliminar.type = "button";
      btnEliminar.title = `Eliminar ${unidad}`;
      btnEliminar.textContent = "✕";
      btnEliminar.style.cssText =
        "border:none;background:transparent;cursor:pointer;padding:0 2px;font-size:12px;color:#b91c1c;";
      btnEliminar.addEventListener("click", () => eliminarUnidadEnAmbosLados(unidad));

      chip.appendChild(txt);
      chip.appendChild(btnEditar);
      chip.appendChild(btnEliminar);
      cont.appendChild(chip);
    });
  });
}

window.registrarRubroYRefrescar = registrarRubroYRefrescar;
window.refrescarListaRubrosMercancia = registrarRubroYRefrescar;
window.sincronizarUnidadEnAmbosLados = sincronizarUnidadEnAmbosLados;
window.editarUnidadEnAmbosLados = editarUnidadEnAmbosLados;
window.eliminarUnidadEnAmbosLados = eliminarUnidadEnAmbosLados;
window.renderGestorUnidadesEspejo = renderGestorUnidadesEspejo;

// ============================================================================
// COMPRAS
// ============================================================================
function renderSelectProveedoresCompra() {
  const selProv = document.getElementById("cmp-proveedor");
  if (!selProv) return;
  const prev = compraEditandoId
    ? AppState.compras.find((c) => c.id === compraEditandoId)?.proveedorId || selProv.value
    : selProv.value;
  selProv.innerHTML = "";

  if (AppState.proveedores.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "Sin proveedores registrados";
    selProv.appendChild(opt);
  } else {
    AppState.proveedores.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.nombreTienda;
      selProv.appendChild(opt);
    });
    if (prev && Array.from(selProv.options).some((o) => o.value === prev)) {
      selProv.value = prev;
    }
  }

  renderSelectProductosCompra();
}

function renderSelectProductosCompra(productoPreferido = null) {
  const selProv = document.getElementById("cmp-proveedor");
  const selProd = document.getElementById("cmp-producto");
  if (!selProd) return;

  const prev = productoPreferido || selProd.value;
  const prov = AppState.proveedores.find((p) => p.id === selProv?.value);
  const listaProds =
    prov && Array.isArray(prov.productos) && prov.productos.length > 0
      ? prov.productos
      : getNombresRubrosMercancia();

  selProd.innerHTML = "";
  listaProds.forEach((prod) => {
    const opt = document.createElement("option");
    opt.value = prod;
    opt.textContent = prod;
    selProd.appendChild(opt);
  });

  if (prev && Array.from(selProd.options).some((o) => o.value === prev)) {
    selProd.value = prev;
  }

  renderSelectUnidadesCompra();
}

function renderSelectUnidadesCompra(unidadPreferida = null) {
  asegurarCatalogosUnidadesEspejo();
  const selProd = document.getElementById("cmp-producto");
  const selUni = document.getElementById("cmp-unidad");
  if (!selUni) return;

  const prev = unidadPreferida || selUni.value;
  const cfg = getConfigRubro(selProd?.value);
  const unidades = Array.from(
    new Set([
      ...(Array.isArray(cfg?.unidadesCompra) ? cfg.unidadesCompra : []),
      ...(AppState.unidadesCompraCatalogo || [])
    ].filter(Boolean))
  );

  selUni.innerHTML = "";
  unidades.forEach((u) => {
    const opt = document.createElement("option");
    opt.value = u;
    opt.textContent = u;
    selUni.appendChild(opt);
  });

  if (prev && Array.from(selUni.options).some((o) => o.value === prev)) {
    selUni.value = prev;
  }

  renderGestorUnidadesEspejo();
  calcularVistaCompra();
}

function calcularVistaCompra() {
  const cantidad = Number(document.getElementById("cmp-cantidad")?.value || 0);
  const kgPorPano = Number(document.getElementById("cmp-kg-por-pano")?.value || 0);
  const precio = Number(document.getElementById("cmp-precio")?.value || 0);

  const kgTotales = kgPorPano > 0 ? cantidad * kgPorPano : cantidad;
  const baseCobro = kgPorPano > 0 ? kgTotales : cantidad;
  const totalUsd = baseCobro * precio;

  const totalEl = document.getElementById("cmp-total-usd");
  const kgEl = document.getElementById("cmp-kg-total-display");

  if (totalEl) totalEl.textContent = fmtUSD(totalUsd);
  if (kgEl) kgEl.textContent = `${fmtMoney(kgTotales)} kg`;
}

function setModoEdicionCompra(cmp) {
  const form = document.getElementById("form-compra");
  const submitBtn = form?.querySelector('button[type="submit"]');
  let cancelBtn = document.getElementById("btn-cancel-edit-cmp");

  if (!cmp) {
    compraEditandoId = null;
    if (submitBtn) submitBtn.textContent = "Guardar Compra";
    cancelBtn?.remove();
    return;
  }

  compraEditandoId = cmp.id;
  const selProv = document.getElementById("cmp-proveedor");
  if (selProv && cmp.proveedorId) selProv.value = cmp.proveedorId;
  renderSelectProductosCompra(cmp.producto);
  renderSelectUnidadesCompra(cmp.unidad);

  document.getElementById("cmp-cantidad").value = cmp.cantidad ?? "";
  document.getElementById("cmp-kg-por-pano").value = cmp.kgPorPano ?? "";
  document.getElementById("cmp-precio").value = cmp.precioCompraUsd ?? "";
  document.getElementById("cmp-ubicacion").value = cmp.ubicacion || "";
  if (document.getElementById("cmp-time")) {
    document.getElementById("cmp-time").value = cmp.time || ahoraTimeStr();
  }

  calcularVistaCompra();

  if (submitBtn) {
    submitBtn.textContent = "Actualizar Compra";
    if (!cancelBtn && submitBtn.parentElement) {
      cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.id = "btn-cancel-edit-cmp";
      cancelBtn.className = "btn-ghost";
      cancelBtn.style.marginLeft = "8px";
      cancelBtn.textContent = "Cancelar Edición";
      cancelBtn.addEventListener("click", () => {
        form.reset();
        setModoEdicionCompra(null);
        refrescarTimeEstatico();
        calcularVistaCompra();
      });
      submitBtn.parentElement.appendChild(cancelBtn);
    }
  }
  document.getElementById("cmp-cantidad")?.focus();
}

function initComprasEvents() {
  ["cmp-cantidad", "cmp-kg-por-pano", "cmp-precio"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", calcularVistaCompra);
  });

  document.getElementById("cmp-proveedor")?.addEventListener("change", () => {
    renderSelectProductosCompra();
  });

  document.getElementById("cmp-producto")?.addEventListener("change", () => {
    renderSelectUnidadesCompra();
  });

  document.getElementById("btn-cmp-add-rubro")?.addEventListener("click", () => {
    if (typeof abrirModalNuevoRubro === "function") abrirModalNuevoRubro();
  });

  document.getElementById("btn-cmp-add-unidad")?.addEventListener("click", async () => {
    const nueva = prompt("Nueva unidad (aplica a Compra y Venta, ej: Cajas, Paño, Saco):");
    if (!nueva) return;
    const limpio = nueva.trim();
    if (!limpio) return;
    const nombreProd = document.getElementById("cmp-producto")?.value || null;
    await sincronizarUnidadEnAmbosLados(limpio, null, nombreProd);
  });

  document.getElementById("form-compra")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const provId = document.getElementById("cmp-proveedor").value;
    const prov = AppState.proveedores.find((p) => p.id === provId);
    const producto = document.getElementById("cmp-producto").value;
    const unidad = document.getElementById("cmp-unidad").value || "Paño";
    const cantidad = Number(document.getElementById("cmp-cantidad").value || 0);
    const kgPorPano = Number(document.getElementById("cmp-kg-por-pano").value || 0);
    const precioCompraUsd = Number(document.getElementById("cmp-precio").value || 0);
    const ubicacion = (document.getElementById("cmp-ubicacion").value || "").trim();

    if (!producto || cantidad <= 0 || precioCompraUsd <= 0) {
      alert("Complete producto, cantidad y precio de compra válidos.");
      return;
    }

    const kgTotales = Number((kgPorPano > 0 ? cantidad * kgPorPano : cantidad).toFixed(2));
    const baseCobro = kgPorPano > 0 ? kgTotales : cantidad;
    const totalUsd = Number((baseCobro * precioCompraUsd).toFixed(2));
    const proveedorNombre = prov ? prov.nombreTienda : "Proveedor General";
    const timeStr = document.getElementById("cmp-time")?.value || ahoraTimeStr();

    if (compraEditandoId) {
      const idx = AppState.compras.findIndex((c) => c.id === compraEditandoId);
      if (idx !== -1) {
        AppState.compras[idx] = {
          ...AppState.compras[idx],
          time: timeStr,
          proveedorId: provId || "",
          proveedorNombre,
          producto,
          unidad,
          cantidad,
          kgPorPano,
          kgTotales,
          precioCompraUsd,
          totalUsd,
          ubicacion: ubicacion || `${proveedorNombre} - Punto de carga`
        };
      }
      e.target.reset();
      setModoEdicionCompra(null);
      refrescarTimeEstatico();
      saveState();
      renderTodo();
      return;
    }

    const compra = {
      id: uid("lot"),
      time: timeStr,
      fecha: hoyISO(),
      ubicacion: ubicacion || `${proveedorNombre} - Punto de carga`,
      lat: AppState.coords?.lat,
      lng: AppState.coords?.lng,
      proveedorId: provId || "",
      proveedorNombre,
      producto,
      unidad,
      cantidad,
      kgPorPano,
      kgTotales,
      precioCompraUsd,
      totalUsd
    };

    AppState.compras.unshift(compra);
    e.target.reset();
    refrescarTimeEstatico();
    saveState();
    renderTodo();

    await enviarASheetsSeguro({
      action: "registrarCompra",
      datos: {
        id_productor: compra.proveedorId,
        nombre_productor: compra.proveedorNombre,
        variedad: compra.producto,
        kilos: compra.kgTotales,
        precio_unitario: compra.precioCompraUsd,
        fecha_hora: compra.time,
        lat: compra.lat,
        lng: compra.lng,
        notas: JSON.stringify({
          id_lote_producto: compra.id,
          time: compra.time,
          ubicacion: compra.ubicacion,
          unidad: compra.unidad,
          cantidad: compra.cantidad,
          kgPorPano: compra.kgPorPano,
          kgTotales: compra.kgTotales
        })
      }
    });
  });
}

function renderCompras() {
  const tbody = document.getElementById("compras-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  AppState.compras.forEach((c) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${c.time || c.fecha}</strong><br><small>${c.ubicacion || "—"}</small></td>
      <td>${c.proveedorNombre}</td>
      <td><strong>${c.producto}</strong><br><small>${c.id}</small></td>
      <td>${c.unidad || "Paño"}: ${fmtMoney(c.cantidad)} · <strong>${fmtMoney(c.kgTotales)} kg</strong></td>
      <td>${fmtUSD(c.precioCompraUsd)} · <strong>${fmtUSD(c.totalUsd)}</strong></td>
      <td style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn-secondary btn-edit-cmp">Editar</button>
        <button type="button" class="btn-danger-outline btn-del-cmp">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-edit-cmp").addEventListener("click", () => setModoEdicionCompra(c));
    tr.querySelector(".btn-del-cmp").addEventListener("click", async () => {
      if (confirm(`¿Eliminar lote de compra "${c.id}"?`)) {
        if (compraEditandoId === c.id) setModoEdicionCompra(null);
        AppState.compras = AppState.compras.filter((x) => x.id !== c.id);
        saveState();
        renderTodo();
        await enviarASheetsSeguro({ action: "eliminarCompra", id: c.id });
      }
    });
    tbody.appendChild(tr);
  });
}
// ============================================================================
// VENTAS
// ============================================================================
function renderSelectClientesVenta() {
  const selCli = document.getElementById("vta-cliente");
  if (!selCli) return;
  const prev = ventaEditandoId
    ? AppState.ventas.find((v) => v.id === ventaEditandoId)?.clienteId || selCli.value
    : selCli.value;
  selCli.innerHTML = "";

  if (AppState.clientes.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "Sin clientes registrados";
    selCli.appendChild(opt);
  } else {
    AppState.clientes.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = c.nombreApellidos;
      selCli.appendChild(opt);
    });
    if (prev && Array.from(selCli.options).some((o) => o.value === prev)) {
      selCli.value = prev;
    }
  }

  renderSelectProductosVenta();
}

function renderSelectProductosVenta(productoPreferido = null, lotePreferido = null, unidadPreferida = null) {
  const selProd = document.getElementById("vta-producto");
  const selLote = document.getElementById("vta-id-producto");
  if (!selProd || !selLote) return;

  const prevProd = productoPreferido || selProd.value;
  const prodsDisponibles = Array.from(
    new Set([
      ...getNombresRubrosMercancia(),
      ...AppState.compras.map((c) => c.producto).filter(Boolean)
    ])
  );

  selProd.innerHTML = "";
  prodsDisponibles.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p;
    opt.textContent = p;
    selProd.appendChild(opt);
  });

  if (prevProd && Array.from(selProd.options).some((o) => o.value === prevProd)) {
    selProd.value = prevProd;
  }

  const productoActual = selProd.value;
  const lotesProd = AppState.compras.filter((c) => c.producto === productoActual);
  const prevLote = lotePreferido || selLote.value;

  selLote.innerHTML = "";
  if (lotesProd.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "Sin lote en compra";
    selLote.appendChild(opt);
  } else {
    lotesProd.forEach((l) => {
      const opt = document.createElement("option");
      opt.value = l.id;
      opt.textContent = `${l.id} (${fmtMoney(l.kgTotales)} kg · ${l.proveedorNombre})`;
      selLote.appendChild(opt);
    });
    if (prevLote && Array.from(selLote.options).some((o) => o.value === prevLote)) {
      selLote.value = prevLote;
    }
  }

  renderSelectUnidadesVenta(unidadPreferida);
}

function renderSelectUnidadesVenta(unidadPreferida = null) {
  asegurarCatalogosUnidadesEspejo();
  const selProd = document.getElementById("vta-producto");
  const selUni = document.getElementById("vta-unidad");
  if (!selUni) return;

  const prev = unidadPreferida || selUni.value;
  const cfg = getConfigRubro(selProd?.value);
  const unidades = Array.from(
    new Set([
      ...(Array.isArray(cfg?.unidadesVenta) ? cfg.unidadesVenta : []),
      ...(AppState.unidadesVentaCatalogo || [])
    ].filter(Boolean))
  );

  selUni.innerHTML = "";
  unidades.forEach((u) => {
    const opt = document.createElement("option");
    opt.value = u;
    opt.textContent = u;
    selUni.appendChild(opt);
  });

  if (prev && Array.from(selUni.options).some((o) => o.value === prev)) {
    selUni.value = prev;
  }

  renderGestorUnidadesEspejo();
  calcularVistaVenta();
}

function calcularVistaVenta() {
  const kilos = Number(document.getElementById("vta-kilos")?.value || 0);
  const devKg = Number(document.getElementById("vta-devolucion-kg")?.value || 0);
  const precio = Number(document.getElementById("vta-precio")?.value || 0);
  const abonoInicial = Number(document.getElementById("vta-abono-monto")?.value || 0);

  const kilosNetos = Math.max(0, kilos - devKg);
  const totalNeto = kilosNetos * precio;
  const resta = Math.max(0, totalNeto - abonoInicial);

  const totEl = document.getElementById("vta-total-display");
  const resEl = document.getElementById("vta-resta-display");

  if (totEl) totEl.textContent = fmtUSD(totalNeto);
  if (resEl) resEl.textContent = fmtUSD(resta);
}

function setModoEdicionVenta(vta) {
  const form = document.getElementById("form-venta");
  const submitBtn = form?.querySelector('button[type="submit"]');
  let cancelBtn = document.getElementById("btn-cancel-edit-vta");

  if (!vta) {
    ventaEditandoId = null;
    if (submitBtn) submitBtn.textContent = "Guardar Venta";
    cancelBtn?.remove();
    return;
  }

  ventaEditandoId = vta.id;
  const selCli = document.getElementById("vta-cliente");
  if (selCli && vta.clienteId) selCli.value = vta.clienteId;
  renderSelectProductosVenta(vta.producto, vta.idProducto, vta.unidad);

  document.getElementById("vta-kilos").value = vta.kilos ?? "";
  document.getElementById("vta-precio").value = vta.precioVentaUsd ?? "";
  const abonoIni = Array.isArray(vta.abonos) && vta.abonos[0] ? vta.abonos[0].monto : 0;
  document.getElementById("vta-abono-monto").value = abonoIni;
  document.getElementById("vta-devolucion-kg").value = vta.devolucionKg ?? 0;
  document.getElementById("vta-devolucion-nota").value = vta.devolucionNota || "";
  if (document.getElementById("vta-time")) {
    document.getElementById("vta-time").value = vta.time || ahoraTimeStr();
  }

  calcularVistaVenta();

  if (submitBtn) {
    submitBtn.textContent = "Actualizar Venta";
    if (!cancelBtn && submitBtn.parentElement) {
      cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.id = "btn-cancel-edit-vta";
      cancelBtn.className = "btn-ghost";
      cancelBtn.style.marginLeft = "8px";
      cancelBtn.textContent = "Cancelar Edición";
      cancelBtn.addEventListener("click", () => {
        form.reset();
        setModoEdicionVenta(null);
        refrescarTimeEstatico();
        calcularVistaVenta();
      });
      submitBtn.parentElement.appendChild(cancelBtn);
    }
  }
  document.getElementById("vta-kilos")?.focus();
}

function abrirModalAbonoVenta(ventaId) {
  const vta = AppState.ventas.find((v) => v.id === ventaId);
  if (!vta) return;

  const modal = document.getElementById("modal-abono-venta");
  const ctx = document.getElementById("modal-abono-contexto");
  const inpId = document.getElementById("abn-venta-id");
  const inpMonto = document.getElementById("abn-monto");
  const inpFecha = document.getElementById("abn-fecha");

  if (inpId) inpId.value = vta.id;
  if (ctx) {
    ctx.textContent = `Cliente: ${vta.clienteNombre} · Producto: ${vta.producto} · Saldo pendiente: ${fmtUSD(vta.restaUsd)}`;
  }
  if (inpMonto) {
    inpMonto.value = vta.restaUsd > 0 ? Number(vta.restaUsd).toFixed(2) : "";
    inpMonto.max = vta.restaUsd > 0 ? Number(vta.restaUsd).toFixed(2) : "";
  }
  if (inpFecha && !inpFecha.value) inpFecha.value = hoyISO();

  modal?.classList.remove("hidden");
  inpMonto?.focus();
}

function initVentasEvents() {
  ["vta-kilos", "vta-devolucion-kg", "vta-precio", "vta-abono-monto"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", calcularVistaVenta);
  });

  document.getElementById("vta-producto")?.addEventListener("change", () => {
    renderSelectProductosVenta();
  });

  document.getElementById("btn-vta-add-unidad")?.addEventListener("click", async () => {
    const nueva = prompt("Nueva unidad (aplica a Compra y Venta, ej: Cajas, kg detallados, Paño):");
    if (!nueva) return;
    const limpio = nueva.trim();
    if (!limpio) return;
    const nombreProd = document.getElementById("vta-producto")?.value || null;
    await sincronizarUnidadEnAmbosLados(limpio, null, nombreProd);
  });

  document.getElementById("btn-close-modal-abono")?.addEventListener("click", () => {
    document.getElementById("modal-abono-venta")?.classList.add("hidden");
  });

  document.getElementById("form-abono-venta")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ventaId = document.getElementById("abn-venta-id").value;
    const monto = Number(document.getElementById("abn-monto").value || 0);
    const fecha = document.getElementById("abn-fecha").value || hoyISO();

    const vta = AppState.ventas.find((v) => v.id === ventaId);
    if (!vta || monto <= 0) return;

    const montoAplicado = Math.min(monto, Number(vta.restaUsd || 0));
    if (montoAplicado <= 0) return;

    if (!Array.isArray(vta.abonos)) vta.abonos = [];
    vta.abonos.push({
      id: uid("abn"),
      fecha,
      monto: Number(montoAplicado.toFixed(2))
    });

    const totalAbonado = vta.abonos.reduce((acc, a) => acc + Number(a.monto || 0), 0);
    vta.restaUsd = Number(Math.max(0, Number(vta.totalVentaNetoUsd || 0) - totalAbonado).toFixed(2));

    document.getElementById("modal-abono-venta")?.classList.add("hidden");
    saveState();
    renderTodo();

    await enviarASheetsSeguro({
      action: "registrarAbono",
      datos: {
        id_operacion: vta.id,
        id_contraparte: vta.clienteId,
        nombre_contraparte: vta.clienteNombre,
        monto_moneda: montoAplicado,
        fecha_hora: fecha,
        tipo_movimiento: "cobro_venta"
      }
    });
  });

  document.getElementById("form-venta")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const cliId = document.getElementById("vta-cliente").value;
    const cli = AppState.clientes.find((c) => c.id === cliId);
    const producto = document.getElementById("vta-producto").value;
    const idProducto = document.getElementById("vta-id-producto").value;
    const unidad = document.getElementById("vta-unidad").value || "kg detallados";
    const kilos = Number(document.getElementById("vta-kilos").value || 0);
    const precioVentaUsd = Number(document.getElementById("vta-precio").value || 0);
    const abonoInicial = Number(document.getElementById("vta-abono-monto").value || 0);
    const abonoFecha = document.getElementById("vta-abono-fecha").value || hoyISO();
    const devolucionKg = Number(document.getElementById("vta-devolucion-kg").value || 0);
    const devolucionNota = (document.getElementById("vta-devolucion-nota").value || "").trim();
    const fileInput = document.getElementById("vta-foto");
    const file = fileInput?.files?.[0];

    if (!producto || kilos <= 0 || precioVentaUsd <= 0) {
      alert("Complete producto, kilos/cantidad y precio de venta válidos.");
      return;
    }

    const kilosNetos = Math.max(0, Number((kilos - devolucionKg).toFixed(2)));
    const totalVentaNetoUsd = Number((kilosNetos * precioVentaUsd).toFixed(2));
    const clienteNombre = cli ? cli.nombreApellidos : "Cliente General";
    const timeStr = document.getElementById("vta-time")?.value || ahoraTimeStr();

    const leerFotoBase64 = () =>
      new Promise((resolve) => {
        if (!file) return resolve(null);
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });

    const fotoDataUrl = await leerFotoBase64();

    if (ventaEditandoId) {
      const idx = AppState.ventas.findIndex((v) => v.id === ventaEditandoId);
      if (idx !== -1) {
        const previa = AppState.ventas[idx];
        const abonosExtra = Array.isArray(previa.abonos) ? previa.abonos.slice(1) : [];
        const abonosActualizados =
          abonoInicial > 0
            ? [{ id: uid("abn-ini"), fecha: abonoFecha, monto: abonoInicial }, ...abonosExtra]
            : abonosExtra;
        const totalAbonado = abonosActualizados.reduce((acc, a) => acc + Number(a.monto || 0), 0);
        const restaUsd = Number(Math.max(0, totalVentaNetoUsd - totalAbonado).toFixed(2));

        AppState.ventas[idx] = {
          ...previa,
          time: timeStr,
          clienteId: cliId || "",
          clienteNombre,
          producto,
          idProducto: idProducto || previa.idProducto || "",
          unidad,
          kilos,
          precioVentaUsd,
          totalVentaNetoUsd,
          abonos: abonosActualizados,
          restaUsd,
          devolucionKg,
          devolucionNota,
          fotoUrl: fotoDataUrl || previa.fotoUrl || null
        };
      }
      e.target.reset();
      setModoEdicionVenta(null);
      refrescarTimeEstatico();
      saveState();
      renderTodo();
      return;
    }

    const abonos =
      abonoInicial > 0 ? [{ id: uid("abn-ini"), fecha: abonoFecha, monto: abonoInicial }] : [];
    const totalAbonado = abonos.reduce((acc, a) => acc + Number(a.monto || 0), 0);
    const restaUsd = Number(Math.max(0, totalVentaNetoUsd - totalAbonado).toFixed(2));

    const venta = {
      id: uid("vta"),
      time: timeStr,
      fecha: hoyISO(),
      clienteId: cliId || "",
      clienteNombre,
      producto,
      idProducto: idProducto || "",
      unidad,
      kilos,
      precioVentaUsd,
      totalVentaNetoUsd,
      abonos,
      restaUsd,
      devolucionKg,
      devolucionNota,
      fotoUrl: fotoDataUrl,
      lat: AppState.coords?.lat,
      lng: AppState.coords?.lng
    };

    AppState.ventas.unshift(venta);
    e.target.reset();
    if (document.getElementById("vta-abono-fecha")) {
      document.getElementById("vta-abono-fecha").value = hoyISO();
    }
    refrescarTimeEstatico();
    saveState();
    renderTodo();

    await enviarASheetsSeguro({
      action: "registrarVentaYDespacho",
      datos: {
        id_orden_despacho: venta.id,
        id_comprador: venta.clienteId,
        nombre_comprador: venta.clienteNombre,
        variedad: venta.producto,
        kilos: venta.kilos,
        precio_unitario: venta.precioVentaUsd,
        monto_cobrado_usd: abonoInicial,
        fecha_hora: venta.time,
        lat: venta.lat,
        lng: venta.lng,
        notas: JSON.stringify({
          time: venta.time,
          idProducto: venta.idProducto,
          unidad: venta.unidad,
          kilosBrutos: venta.kilos,
          devolucionKg: venta.devolucionKg,
          devolucionNota: venta.devolucionNota
        })
      }
    });
  });
}

function renderVentas() {
  const tbody = document.getElementById("ventas-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  AppState.ventas.forEach((v) => {
    const abonosArr = Array.isArray(v.abonos) ? v.abonos : [];
    const totalAbonado = abonosArr.reduce((acc, a) => acc + Number(a.monto || 0), 0);
    const resta =
      v.restaUsd !== undefined
        ? Number(v.restaUsd)
        : Number(Math.max(0, Number(v.totalVentaNetoUsd || 0) - totalAbonado).toFixed(2));

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>
        <strong>${v.time || v.fecha}</strong>
        ${v.fotoUrl ? `<br><a href="${v.fotoUrl}" target="_blank" rel="noopener">Ver foto</a>` : ""}
      </td>
      <td>${v.clienteNombre}</td>
      <td><strong>${v.producto}</strong><br><small>${v.idProducto || v.id}</small></td>
      <td>${v.unidad || "kg detallados"}: ${fmtMoney(v.kilos)} · ${fmtUSD(v.precioVentaUsd)}</td>
      <td>
        <strong>${fmtUSD(v.totalVentaNetoUsd)}</strong><br>
        <small>Abonado: ${fmtUSD(totalAbonado)} (${abonosArr.length})</small>
      </td>
      <td>
        <span class="semaforo ${resta > 0 ? "semaforo-amarillo" : "semaforo-verde"}">${fmtUSD(resta)}</span>
      </td>
      <td>
        ${fmtMoney(v.devolucionKg || 0)} kg
        ${v.devolucionNota ? `<br><small>${v.devolucionNota}</small>` : ""}
      </td>
      <td style="display:flex; gap:6px; flex-wrap:wrap;">
        <button type="button" class="btn-secondary btn-edit-vta">Editar</button>
        ${resta > 0 ? `<button type="button" class="btn-primary btn-sm btn-abn-vta">+ Abono</button>` : ""}
        <button type="button" class="btn-danger-outline btn-del-vta">Eliminar</button>
      </td>
    `;

    tr.querySelector(".btn-edit-vta").addEventListener("click", () => setModoEdicionVenta(v));
    tr.querySelector(".btn-abn-vta")?.addEventListener("click", () => abrirModalAbonoVenta(v.id));
    tr.querySelector(".btn-del-vta").addEventListener("click", async () => {
      if (confirm(`¿Eliminar venta "${v.id}"?`)) {
        if (ventaEditandoId === v.id) setModoEdicionVenta(null);
        AppState.ventas = AppState.ventas.filter((x) => x.id !== v.id);
        saveState();
        renderTodo();
        await enviarASheetsSeguro({ action: "eliminarVenta", id: v.id });
      }
    });

    tbody.appendChild(tr);
  });
}

// ============================================================================
// GASTOS Y BALANCE
// ============================================================================
function setModoEdicionGasto(gst) {
  const form = document.getElementById("form-gasto");
  const submitBtn = form?.querySelector('button[type="submit"]');
  let cancelBtn = document.getElementById("btn-cancel-edit-gst");

  if (!gst) {
    gastoEditandoId = null;
    if (submitBtn) submitBtn.textContent = "Guardar Gasto";
    cancelBtn?.remove();
    return;
  }

  gastoEditandoId = gst.id;
  document.getElementById("gasto-concepto").value = gst.concepto || "";
  document.getElementById("gasto-monto").value = gst.monto ?? "";
  document.getElementById("gasto-fecha").value = gst.fecha || hoyISO();

  if (submitBtn) {
    submitBtn.textContent = "Actualizar Gasto";
    if (!cancelBtn && submitBtn.parentElement) {
      cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.id = "btn-cancel-edit-gst";
      cancelBtn.className = "btn-ghost";
      cancelBtn.style.marginLeft = "8px";
      cancelBtn.textContent = "Cancelar Edición";
      cancelBtn.addEventListener("click", () => {
        form.reset();
        setModoEdicionGasto(null);
        if (document.getElementById("gasto-fecha")) {
          document.getElementById("gasto-fecha").value = hoyISO();
        }
      });
      submitBtn.parentElement.appendChild(cancelBtn);
    }
  }
  document.getElementById("gasto-concepto")?.focus();
}

function initGastosEvents() {
  document.getElementById("form-gasto")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const concepto = document.getElementById("gasto-concepto").value.trim();
    const monto = Number(document.getElementById("gasto-monto").value || 0);
    const fecha = document.getElementById("gasto-fecha").value || hoyISO();

    if (!concepto || monto <= 0) return;

    if (gastoEditandoId) {
      const idx = AppState.gastos.findIndex((g) => g.id === gastoEditandoId);
      if (idx !== -1) {
        AppState.gastos[idx] = {
          ...AppState.gastos[idx],
          concepto,
          monto,
          fecha
        };
      }
      e.target.reset();
      setModoEdicionGasto(null);
      if (document.getElementById("gasto-fecha")) {
        document.getElementById("gasto-fecha").value = hoyISO();
      }
      saveState();
      renderTodo();
      return;
    }

    const gasto = {
      id: uid("gst"),
      concepto,
      monto,
      fecha
    };

    AppState.gastos.unshift(gasto);
    e.target.reset();
    if (document.getElementById("gasto-fecha")) {
      document.getElementById("gasto-fecha").value = hoyISO();
    }
    saveState();
    renderTodo();

    await enviarASheetsSeguro({
      action: "registrarGasto",
      datos: {
        descripcion: gasto.concepto,
        monto_moneda: gasto.monto,
        fecha_hora: gasto.fecha
      }
    });
  });
}

function renderBalanceYGastos() {
  const ventasTotales = AppState.ventas.reduce(
    (acc, v) => acc + Number(v.totalVentaNetoUsd || 0),
    0
  );
  const comprasTotales = AppState.compras.reduce(
    (acc, c) => acc + Number(c.totalUsd || 0),
    0
  );
  const gastosOperativos = AppState.gastos.reduce(
    (acc, g) => acc + Number(g.monto || 0),
    0
  );
  const reclamosTotales = AppState.reclamos.reduce(
    (acc, r) => acc + Number(r.monto || 0),
    0
  );
  const gastosYReclamos = gastosOperativos + reclamosTotales;
  const balanceNeto = ventasTotales - comprasTotales - gastosYReclamos;

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = fmtUSD(val);
  };

  setTxt("kpi-ventas", ventasTotales);
  setTxt("kpi-compras", comprasTotales);
  setTxt("kpi-gastos", gastosYReclamos);
  setTxt("kpi-balance", balanceNeto);

  const tbody = document.getElementById("gastos-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  AppState.gastos.forEach((g) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${g.fecha}</td>
      <td>${g.concepto}</td>
      <td><strong>${fmtUSD(g.monto)}</strong></td>
      <td style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn-secondary btn-edit-gst">Editar</button>
        <button type="button" class="btn-danger-outline btn-del-gst">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-edit-gst").addEventListener("click", () => setModoEdicionGasto(g));
    tr.querySelector(".btn-del-gst").addEventListener("click", async () => {
      if (confirm(`¿Eliminar gasto "${g.concepto}"?`)) {
        if (gastoEditandoId === g.id) setModoEdicionGasto(null);
        AppState.gastos = AppState.gastos.filter((x) => x.id !== g.id);
        saveState();
        renderTodo();
        await enviarASheetsSeguro({ action: "eliminarGasto", id: g.id });
      }
    });
    tbody.appendChild(tr);
  });
}

// ============================================================================
// VEHÍCULOS Y PÓLIZAS
// ============================================================================
function evaluarEstadoPoliza(fechaVencStr) {
  if (!fechaVencStr) {
    return { texto: "Sin fecha", clase: "semaforo-amarillo" };
  }
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const venc = new Date(`${fechaVencStr}T00:00:00`);
  if (Number.isNaN(venc.getTime())) {
    return { texto: fechaVencStr, clase: "semaforo-amarillo" };
  }
  const diffDias = Math.ceil((venc - hoy) / (1000 * 60 * 60 * 24));
  if (diffDias < 0) {
    return { texto: `Vencida (${fechaVencStr})`, clase: "semaforo-rojo" };
  }
  if (diffDias <= 20) {
    return { texto: `Por vencer en ${diffDias}d (${fechaVencStr})`, clase: "semaforo-amarillo" };
  }
  return { texto: `Vigente (${fechaVencStr})`, clase: "semaforo-verde" };
}

function setModoEdicionVehiculo(veh) {
  const form = document.getElementById("form-vehiculo");
  const submitBtn = form?.querySelector('button[type="submit"]');
  let cancelBtn = document.getElementById("btn-cancel-edit-veh");

  if (!veh) {
    vehiculoEditandoId = null;
    if (submitBtn) submitBtn.textContent = "Guardar Vehículo y Póliza";
    cancelBtn?.remove();
    return;
  }

  vehiculoEditandoId = veh.id;
  document.getElementById("veh-placa").value = veh.placa || "";
  document.getElementById("veh-marca-modelo").value = veh.marcaModelo || "";
  document.getElementById("veh-aseguradora").value = veh.aseguradora || "";
  document.getElementById("veh-poliza").value = veh.poliza || "";
  document.getElementById("veh-cobertura").value = veh.cobertura || "Cobertura Amplia";
  document.getElementById("veh-vencimiento").value = veh.vencimiento || hoyISO();
  document.getElementById("veh-km").value = veh.km ?? 0;
  document.getElementById("veh-mantenimiento").value = veh.mantenimiento || hoyISO();

  if (submitBtn) {
    submitBtn.textContent = "Actualizar Vehículo y Póliza";
    if (!cancelBtn && submitBtn.parentElement) {
      cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.id = "btn-cancel-edit-veh";
      cancelBtn.className = "btn-ghost";
      cancelBtn.style.marginLeft = "8px";
      cancelBtn.textContent = "Cancelar Edición";
      cancelBtn.addEventListener("click", () => {
        form.reset();
        setModoEdicionVehiculo(null);
      });
      submitBtn.parentElement.appendChild(cancelBtn);
    }
  }
  document.getElementById("veh-placa")?.focus();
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

    if (!placa || !marcaModelo || !aseguradora || !poliza) return;

    if (vehiculoEditandoId) {
      const idx = AppState.vehiculos.findIndex((v) => v.id === vehiculoEditandoId);
      if (idx !== -1) {
        AppState.vehiculos[idx] = {
          ...AppState.vehiculos[idx],
          placa,
          marcaModelo,
          aseguradora,
          poliza,
          cobertura,
          vencimiento,
          km,
          mantenimiento
        };
      }
      e.target.reset();
      setModoEdicionVehiculo(null);
      saveState();
      renderTodo();
      return;
    }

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
    renderTodo();

    await enviarASheetsSeguro({
      action: "guardarVehiculo",
      datos: {
        alias: veh.placa,
        datos_unidad: veh.marcaModelo,
        aseguradora: veh.aseguradora,
        numero_poliza: veh.poliza,
        cobertura: veh.cobertura,
        vencimiento_poliza: veh.vencimiento,
        km_actual: veh.km,
        ultimo_mantenimiento: veh.mantenimiento
      }
    });
  });
}

function renderVehiculos() {
  const tbody = document.getElementById("vehiculos-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  AppState.vehiculos.forEach((v) => {
    const est = evaluarEstadoPoliza(v.vencimiento);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${v.placa}</strong><br><small>${v.marcaModelo}</small></td>
      <td>${v.aseguradora}<br><small>Póliza: ${v.poliza}</small></td>
      <td>${v.cobertura}</td>
      <td><span class="semaforo ${est.clase}">${est.texto}</span></td>
      <td>${Number(v.km || 0).toLocaleString("es-VE")} km<br><small>Mtto: ${v.mantenimiento || "—"}</small></td>
      <td style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn-secondary btn-edit-veh">Editar</button>
        <button type="button" class="btn-danger-outline btn-del-veh">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-edit-veh").addEventListener("click", () => setModoEdicionVehiculo(v));
    tr.querySelector(".btn-del-veh").addEventListener("click", () => {
      if (confirm(`¿Eliminar vehículo "${v.placa}"?`)) {
        if (vehiculoEditandoId === v.id) setModoEdicionVehiculo(null);
        AppState.vehiculos = AppState.vehiculos.filter((x) => x.id !== v.id);
        saveState();
        renderTodo();
      }
    });
    tbody.appendChild(tr);
  });
}

// ============================================================================
// LISTENER COMPARTIDO PARA "+ NUEVO RUBRO" / "GUARDAR RUBRO" Y ARRANQUE
// ============================================================================
function initRubrosCompartidosEvents() {
  document.addEventListener("click", async (ev) => {
    const btn = ev.target?.closest?.("button, input[type='submit'], input[type='button']");
    if (!btn) return;

    const texto = String(btn.textContent || btn.value || "").trim().toLowerCase();
    const esProveedor = Boolean(
      btn.closest("#seccion-proveedores, #view-proveedores, [data-vista='proveedores'], #form-proveedor")
    );
    const origen = esProveedor ? "proveedores" : "mercancia";

    if (texto === "+ nuevo rubro" || texto === "nuevo rubro") {
      if (typeof abrirModalNuevoRubro === "function") {
        setTimeout(() => {
          const modalAbierto = document.querySelector(".modal:not(.hidden), [role='dialog']:not(.hidden)");
          if (!modalAbierto) abrirModalNuevoRubro({ origen });
        }, 10);
      }
      return;
    }

    if (texto === "guardar rubro") {
      const contenedor = btn.closest("form, .modal, [role='dialog'], section, div, article") || document;
      const inputNombre = contenedor.querySelector(
        "input[name*='rubro' i], input[id*='rubro' i], input[placeholder*='rubro' i], input[type='text']:not([readonly]):not([disabled]), input:not([type]):not([readonly]):not([disabled])"
      );
      const nombreIngresado = String(inputNombre?.value || "").trim();

      setTimeout(async () => {
        await registrarRubroYRefrescar(
          nombreIngresado ? { nombre: nombreIngresado } : null,
          origen
        );
      }, 30);
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  asegurarCatalogosUnidadesEspejo();
  renderGestorUnidadesEspejo();
  initRubrosCompartidosEvents();
  initComprasEvents();
  initVentasEvents();
  initGastosEvents();
  initVehiculosEvents();
});
