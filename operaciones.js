const OperacionMediaDraft = {
  fotoVentaBase64: ""
};

let compraEditandoId = null;
let ventaEditandoId = null;
let gastoEditandoId = null;
let vehiculoEditandoId = null;

function renderSelectProveedoresCompra() {
  const selProv = document.getElementById("cmp-proveedor");
  if (!selProv) return;
  const prev = selProv.value;
  selProv.innerHTML = "";

  if (AppState.proveedores.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "Registre un proveedor primero";
    selProv.appendChild(opt);
    renderProductosDeProveedorCompra("");
    return;
  }

  AppState.proveedores.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = `${p.nombreTienda} (${p.telefono})`;
    selProv.appendChild(opt);
  });

  if (prev && Array.from(selProv.options).some((o) => o.value === prev)) {
    selProv.value = prev;
  }
  renderProductosDeProveedorCompra(selProv.value);
}

function renderProductosDeProveedorCompra(proveedorId, productoPreferido = null) {
  const selProd = document.getElementById("cmp-producto");
  if (!selProd) return;
  const prev = productoPreferido || selProd.value;
  selProd.innerHTML = "";

  const prov = AppState.proveedores.find((p) => p.id === proveedorId);
  const lista =
    prov && Array.isArray(prov.productos) && prov.productos.length > 0
      ? [...prov.productos]
      : [...getNombresRubrosMercancia()];

  if (prev && !lista.includes(prev)) {
    lista.unshift(prev);
  }

  lista.forEach((pr) => {
    const opt = document.createElement("option");
    opt.value = pr;
    opt.textContent = pr;
    selProd.appendChild(opt);
  });

  if (prev && Array.from(selProd.options).some((o) => o.value === prev)) {
    selProd.value = prev;
  }
  actualizarUnidadesCompraPorProducto(selProd.value);
}

function actualizarUnidadesCompraPorProducto(nombreProducto, unidadPreferida = null) {
  const selUnidad = document.getElementById("cmp-unidad");
  if (!selUnidad) return;
  const prev = unidadPreferida || selUnidad.value;
  const cfg = getConfigRubro(nombreProducto);
  const unidades =
    Array.isArray(cfg.unidadesCompra) && cfg.unidadesCompra.length > 0
      ? [...cfg.unidadesCompra]
      : [...AppState.unidadesCompraCatalogo];

  if (prev && !unidades.includes(prev)) {
    unidades.unshift(prev);
  }

  selUnidad.innerHTML = "";
  unidades.forEach((u) => {
    const opt = document.createElement("option");
    opt.value = u;
    opt.textContent = u;
    selUnidad.appendChild(opt);
  });

  if (prev && Array.from(selUnidad.options).some((o) => o.value === prev)) {
    selUnidad.value = prev;
  }
}

function calcularVistaCompra() {
  const cant = Number(document.getElementById("cmp-cantidad")?.value || 0);
  const kgPorPano = Number(document.getElementById("cmp-kg-por-pano")?.value || 0);
  const precio = Number(document.getElementById("cmp-precio")?.value || 0);

  const kgTotales = kgPorPano > 0 ? Number((cant * kgPorPano).toFixed(2)) : cant;
  const baseCobro = kgPorPano > 0 ? kgTotales : cant;
  const total = Number((baseCobro * precio).toFixed(2));

  const totalEl = document.getElementById("cmp-total-usd");
  const kgEl = document.getElementById("cmp-kg-total-display");
  if (totalEl) totalEl.textContent = fmtUSD(total);
  if (kgEl) kgEl.textContent = `${fmtMoney(kgTotales)} kg`;

  return { kgTotales, total };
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
  if (selProv) {
    selProv.value = cmp.proveedorId || "";
    renderProductosDeProveedorCompra(selProv.value, cmp.producto);
  }
  actualizarUnidadesCompraPorProducto(cmp.producto, cmp.unidad);
  document.getElementById("cmp-cantidad").value = cmp.cantidad ?? "";
  document.getElementById("cmp-kg-por-pano").value = cmp.kgPorPano ?? "";
  document.getElementById("cmp-precio").value = cmp.precioCompraUsd ?? "";
  document.getElementById("cmp-ubicacion").value = cmp.ubicacion || "";
  if (cmp.time) document.getElementById("cmp-time").value = cmp.time;
  calcularVistaCompra();

  if (submitBtn) {
    submitBtn.textContent = "Actualizar Compra";
    if (!cancelBtn && submitBtn.parentElement) {
      cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.id = "btn-cancel-edit-cmp";
      cancelBtn.className = "btn-ghost full-width";
      cancelBtn.style.marginTop = "6px";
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

function renderSelectClientesVenta() {
  const selCli = document.getElementById("vta-cliente");
  if (!selCli) return;
  const prev = selCli.value;
  selCli.innerHTML = "";

  if (AppState.clientes.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "Registre un cliente primero";
    selCli.appendChild(opt);
    renderProductosYIdsVenta();
    return;
  }

  AppState.clientes.forEach((c) => {
    const opt = document.createElement("option");
    opt.value = c.id;
    opt.textContent = `${c.nombreApellidos} (${c.cedula})`;
    selCli.appendChild(opt);
  });

  if (prev && Array.from(selCli.options).some((o) => o.value === prev)) {
    selCli.value = prev;
  }
  renderProductosYIdsVenta();
}

function actualizarUnidadesVentaPorProducto(nombreProducto, unidadPreferida = null) {
  const selUnidad = document.getElementById("vta-unidad");
  if (!selUnidad) return;
  const prev = unidadPreferida || selUnidad.value;
  const cfg = getConfigRubro(nombreProducto);
  const unidades =
    Array.isArray(cfg.unidadesVenta) && cfg.unidadesVenta.length > 0
      ? [...cfg.unidadesVenta]
      : [...AppState.unidadesVentaCatalogo];

  if (cfg.permiteDetallado && !unidades.includes("kg detallados")) {
    unidades.push("kg detallados");
  }
  if (prev && !unidades.includes(prev)) {
    unidades.unshift(prev);
  }

  selUnidad.innerHTML = "";
  unidades.forEach((u) => {
    const opt = document.createElement("option");
    opt.value = u;
    opt.textContent = u;
    selUnidad.appendChild(opt);
  });

  if (prev && Array.from(selUnidad.options).some((o) => o.value === prev)) {
    selUnidad.value = prev;
  }
}

function renderProductosYIdsVenta(productoPreferido = null, idPreferido = null, unidadPreferida = null) {
  const selProd = document.getElementById("vta-producto");
  const selIdProd = document.getElementById("vta-id-producto");
  const cli = AppState.clientes.find((c) => c.id === document.getElementById("vta-cliente")?.value);

  if (selProd) {
    const prevProd = productoPreferido || selProd.value;
    const disponibles =
      typeof obtenerProductosDisponiblesParaCliente === "function"
        ? obtenerProductosDisponiblesParaCliente()
        : getNombresRubrosMercancia();

    const listaCliente =
      cli && Array.isArray(cli.productos) && cli.productos.length > 0
        ? [...cli.productos]
        : [...disponibles];

    if (prevProd && !listaCliente.includes(prevProd)) {
      listaCliente.unshift(prevProd);
    }

    selProd.innerHTML = "";
    listaCliente.forEach((pr) => {
      const opt = document.createElement("option");
      opt.value = pr;
      opt.textContent = pr;
      selProd.appendChild(opt);
    });

    if (prevProd && Array.from(selProd.options).some((o) => o.value === prevProd)) {
      selProd.value = prevProd;
    }
    actualizarUnidadesVentaPorProducto(selProd.value, unidadPreferida);
  }

  if (selIdProd) {
    const prodActual = selProd?.value || "";
    const lotesCoincidentes = AppState.compras.filter(
      (c) => !prodActual || c.producto === prodActual
    );

    selIdProd.innerHTML = "";
    if (lotesCoincidentes.length === 0) {
      const opt = document.createElement("option");
      opt.value = idPreferido || "ID-GEN-001";
      opt.textContent = `${opt.value} (Lote/Referencia)`;
      selIdProd.appendChild(opt);
    } else {
      lotesCoincidentes.forEach((lote) => {
        const opt = document.createElement("option");
        opt.value = lote.id;
        opt.textContent = `${lote.id} · ${lote.producto} (${fmtMoney(lote.kgTotales || lote.cantidad)} kg · ${lote.unidad})`;
        selIdProd.appendChild(opt);
      });
      if (idPreferido && !Array.from(selIdProd.options).some((o) => o.value === idPreferido)) {
        const extra = document.createElement("option");
        extra.value = idPreferido;
        extra.textContent = `${idPreferido} (Asignado)`;
        selIdProd.appendChild(extra);
      }
    }
    if (idPreferido) selIdProd.value = idPreferido;
  }
}

function calcularVistaVenta() {
  const kilos = Number(document.getElementById("vta-kilos")?.value || 0);
  const precio = Number(document.getElementById("vta-precio")?.value || 0);
  const devKg = Math.max(0, Number(document.getElementById("vta-devolucion-kg")?.value || 0));
  const abonoMonto = Math.max(0, Number(document.getElementById("vta-abono-monto")?.value || 0));

  const kilosNetos = Math.max(0, kilos - devKg);
  const totalVenta = Number((kilosNetos * precio).toFixed(2));
  const resta = Number(Math.max(0, totalVenta - abonoMonto).toFixed(2));

  const totalEl = document.getElementById("vta-total-display");
  const restaEl = document.getElementById("vta-resta-display");
  if (totalEl) totalEl.textContent = fmtUSD(totalVenta);
  if (restaEl) restaEl.textContent = fmtUSD(resta);

  return { kilosNetos, totalVenta, abonoMonto, resta };
}

function setModoEdicionVenta(vta) {
  const form = document.getElementById("form-venta");
  const submitBtn = form?.querySelector('button[type="submit"]');
  let cancelBtn = document.getElementById("btn-cancel-edit-vta");

  if (!vta) {
    ventaEditandoId = null;
    OperacionMediaDraft.fotoVentaBase64 = "";
    if (submitBtn) submitBtn.textContent = "Guardar Venta";
    cancelBtn?.remove();
    return;
  }

  ventaEditandoId = vta.id;
  OperacionMediaDraft.fotoVentaBase64 = vta.fotoBase64 || "";
  document.getElementById("vta-cliente").value = vta.clienteId || "";
  renderProductosYIdsVenta(vta.producto, vta.idProducto, vta.unidad);
  if (vta.time) document.getElementById("vta-time").value = vta.time;
  document.getElementById("vta-kilos").value = vta.kilos ?? "";
  document.getElementById("vta-precio").value = vta.precioVentaUsd ?? "";
  const totalAbonos = Array.isArray(vta.abonos)
    ? vta.abonos.reduce((a, b) => a + Number(b.monto || 0), 0)
    : 0;
  document.getElementById("vta-abono-monto").value = totalAbonos;
  if (Array.isArray(vta.abonos) && vta.abonos[0]?.fecha) {
    document.getElementById("vta-abono-fecha").value = vta.abonos[0].fecha;
  }
  document.getElementById("vta-devolucion-kg").value = vta.devolucionKg ?? 0;
  document.getElementById("vta-devolucion-nota").value = vta.devolucionNota || "";
  calcularVistaVenta();

  if (submitBtn) {
    submitBtn.textContent = "Actualizar Venta";
    if (!cancelBtn && submitBtn.parentElement) {
      cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.id = "btn-cancel-edit-vta";
      cancelBtn.className = "btn-ghost";
      cancelBtn.style.marginTop = "8px";
      cancelBtn.textContent = "Cancelar Edición";
      cancelBtn.addEventListener("click", () => {
        form.reset();
        setModoEdicionVenta(null);
        document.getElementById("vta-abono-fecha").value = hoyISO();
        refrescarTimeEstatico();
        calcularVistaVenta();
      });
      submitBtn.parentElement.appendChild(cancelBtn);
    }
  }
  document.getElementById("vta-kilos")?.focus();
}

function initCompraEvents() {
  document.getElementById("cmp-proveedor")?.addEventListener("change", (e) => {
    renderProductosDeProveedorCompra(e.target.value);
  });

  document.getElementById("cmp-producto")?.addEventListener("change", (e) => {
    actualizarUnidadesCompraPorProducto(e.target.value);
  });

  document.getElementById("btn-cmp-add-rubro")?.addEventListener("click", () => {
    if (typeof abrirModalNuevoRubro === "function") abrirModalNuevoRubro();
  });

  document.getElementById("btn-cmp-add-unidad")?.addEventListener("click", () => {
    const prodActual = document.getElementById("cmp-producto")?.value;
    const nueva = prompt(`Agregar unidad de compra para "${prodActual}":`);
    if (!nueva) return;
    const limpio = nueva.trim();
    if (!limpio) return;

    if (!AppState.unidadesCompraCatalogo.some((u) => u.toLowerCase() === limpio.toLowerCase())) {
      AppState.unidadesCompraCatalogo.push(limpio);
    }
    const cfg = AppState.catalogoMercancia.find(
      (r) => r.nombre.toLowerCase() === String(prodActual || "").toLowerCase()
    );
    if (cfg && !cfg.unidadesCompra.some((u) => u.toLowerCase() === limpio.toLowerCase())) {
      cfg.unidadesCompra.push(limpio);
    }
    saveState();
    actualizarUnidadesCompraPorProducto(prodActual, limpio);
    if (typeof renderMercancia === "function") renderMercancia();
  });

  ["cmp-cantidad", "cmp-kg-por-pano", "cmp-precio"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", calcularVistaCompra);
  });

  document.getElementById("form-compra")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const prov = AppState.proveedores.find((p) => p.id === document.getElementById("cmp-proveedor")?.value);
    const producto = document.getElementById("cmp-producto")?.value;
    const unidad = document.getElementById("cmp-unidad")?.value || "Paño";
    const cantidad = Number(document.getElementById("cmp-cantidad")?.value || 0);
    const kgPorPano = Number(document.getElementById("cmp-kg-por-pano")?.value || 0);
    const precioCompraUsd = Number(document.getElementById("cmp-precio")?.value || 0);
    const ubicacionStr = (document.getElementById("cmp-ubicacion")?.value || "").trim();

    if (!prov) {
      alert("Seleccione o registre un proveedor primero.");
      return;
    }
    if (!producto || cantidad <= 0 || precioCompraUsd <= 0) {
      alert("Complete producto, cantidad y precio de compra.");
      return;
    }

    const kgTotales = kgPorPano > 0 ? Number((cantidad * kgPorPano).toFixed(2)) : cantidad;
    const baseCobro = kgPorPano > 0 ? kgTotales : cantidad;
    const totalUsd = Number((baseCobro * precioCompraUsd).toFixed(2));

    if (compraEditandoId) {
      const idx = AppState.compras.findIndex((c) => c.id === compraEditandoId);
      if (idx !== -1) {
        const anterior = AppState.compras[idx];
        AppState.compras[idx] = {
          ...anterior,
          time: document.getElementById("cmp-time")?.value || anterior.time,
          ubicacion: ubicacionStr,
          proveedorId: prov.id,
          proveedorNombre: prov.nombreTienda,
          producto,
          unidad,
          cantidad,
          kgPorPano,
          kgTotales,
          precioCompraUsd,
          totalUsd
        };
      }
      e.target.reset();
      setModoEdicionCompra(null);
      refrescarTimeEstatico();
      saveState();
      renderTodo();
      calcularVistaCompra();
      return;
    }

    const timeStr = ahoraTimeStr();
    const compra = {
      id: uid("lot"),
      time: timeStr,
      fecha: hoyISO(),
      ubicacion: ubicacionStr,
      lat: AppState.coords?.lat,
      lng: AppState.coords?.lng,
      proveedorId: prov.id,
      proveedorNombre: prov.nombreTienda,
      producto,
      unidad,
      cantidad,
      kgPorPano,
      kgTotales,
      precioCompraUsd,
      totalUsd
    };

    prov.lat = AppState.coords?.lat;
    prov.lng = AppState.coords?.lng;

    AppState.compras.unshift(compra);
    e.target.reset();
    refrescarTimeEstatico();
    saveState();
    renderTodo();
    calcularVistaCompra();

    await apiCall({
      action: "registrarCompra",
      datos: {
        fecha_hora: ahoraISO(),
        id_productor: prov.id,
        nombre_productor: prov.nombreTienda,
        variedad: producto,
        kilos: kgTotales,
        precio_unitario: precioCompraUsd,
        moneda: "USD",
        tasa_cambio: 1,
        lat: AppState.coords?.lat,
        lng: AppState.coords?.lng,
        notas: JSON.stringify({
          id_lote_producto: compra.id,
          unidad,
          cantidad,
          kgPorPano,
          kgTotales,
          time: timeStr,
          ubicacion: ubicacionStr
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
    const detallePano =
      Number(c.kgPorPano || 0) > 0
        ? `${fmtMoney(c.cantidad)} ${c.unidad} × ${fmtMoney(c.kgPorPano)} kg = <strong>${fmtMoney(c.kgTotales)} kg</strong>`
        : `${fmtMoney(c.cantidad)} · <span class="semaforo semaforo-amarillo">${c.unidad}</span>`;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${c.time || c.fecha}</strong><br><small>${c.ubicacion || "—"}</small></td>
      <td><strong>${c.proveedorNombre}</strong></td>
      <td><strong>${c.producto}</strong><br><small>ID: ${c.id}</small></td>
      <td>${detallePano}</td>
      <td>${fmtUSD(c.precioCompraUsd)} /u · <strong>${fmtUSD(c.totalUsd)}</strong></td>
      <td style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn-secondary btn-edit-cmp">Editar</button>
        <button type="button" class="btn-danger-outline btn-del-cmp">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-edit-cmp").addEventListener("click", () => setModoEdicionCompra(c));
    tr.querySelector(".btn-del-cmp").addEventListener("click", async () => {
      if (confirm("¿Eliminar esta compra?")) {
        if (compraEditandoId === c.id) setModoEdicionCompra(null);
        AppState.compras = AppState.compras.filter((x) => x.id !== c.id);
        saveState();
        renderTodo();
        await apiCall({ action: "eliminarCompra", id: c.id });
      }
    });
    tbody.appendChild(tr);
  });
}

function initVentaEvents() {
  document.getElementById("vta-cliente")?.addEventListener("change", () => renderProductosYIdsVenta());
  document.getElementById("vta-producto")?.addEventListener("change", () => renderProductosYIdsVenta());

  document.getElementById("btn-vta-add-unidad")?.addEventListener("click", () => {
    const prodActual = document.getElementById("vta-producto")?.value;
    const nueva = prompt(`Agregar unidad de venta para "${prodActual}" (ej: kg detallados, Cartón, Unidades):`);
    if (!nueva) return;
    const limpio = nueva.trim();
    if (!limpio) return;

    if (!AppState.unidadesVentaCatalogo.some((u) => u.toLowerCase() === limpio.toLowerCase())) {
      AppState.unidadesVentaCatalogo.push(limpio);
    }
    const cfg = AppState.catalogoMercancia.find(
      (r) => r.nombre.toLowerCase() === String(prodActual || "").toLowerCase()
    );
    if (cfg && !cfg.unidadesVenta.some((u) => u.toLowerCase() === limpio.toLowerCase())) {
      cfg.unidadesVenta.push(limpio);
    }
    saveState();
    actualizarUnidadesVentaPorProducto(prodActual, limpio);
    if (typeof renderMercancia === "function") renderMercancia();
  });

  ["vta-kilos", "vta-precio", "vta-devolucion-kg", "vta-abono-monto"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", calcularVistaVenta);
  });

  document.getElementById("vta-foto")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      OperacionMediaDraft.fotoVentaBase64 = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      OperacionMediaDraft.fotoVentaBase64 = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("form-venta")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const cli = AppState.clientes.find((c) => c.id === document.getElementById("vta-cliente")?.value);
    const producto = document.getElementById("vta-producto")?.value;
    const idProducto = document.getElementById("vta-id-producto")?.value || "ID-GEN-001";
    const unidad = document.getElementById("vta-unidad")?.value || "kg detallados";
    const kilos = Number(document.getElementById("vta-kilos")?.value || 0);
    const precioVentaUsd = Number(document.getElementById("vta-precio")?.value || 0);
    const abonoIngresado = Math.max(0, Number(document.getElementById("vta-abono-monto")?.value || 0));
    const abonoFecha = document.getElementById("vta-abono-fecha")?.value || hoyISO();
    const devolucionKg = Math.max(0, Number(document.getElementById("vta-devolucion-kg")?.value || 0));
    const devolucionNota = (document.getElementById("vta-devolucion-nota")?.value || "").trim();

    if (!cli) {
      alert("Seleccione o registre un cliente primero.");
      return;
    }
    if (!producto || kilos <= 0 || precioVentaUsd <= 0) {
      alert("Complete producto, cantidad en kilos y precio de venta.");
      return;
    }

    const kilosNetos = Math.max(0, kilos - devolucionKg);
    const totalVentaNetoUsd = Number((kilosNetos * precioVentaUsd).toFixed(2));

    if (ventaEditandoId) {
      const idx = AppState.ventas.findIndex((v) => v.id === ventaEditandoId);
      if (idx !== -1) {
        const anterior = AppState.ventas[idx];
        const prevAbonos = Array.isArray(anterior.abonos) ? anterior.abonos : [];
        const sumaPrev = prevAbonos.reduce((a, b) => a + Number(b.monto || 0), 0);
        let nuevosAbonos = prevAbonos;
        if (Math.abs(sumaPrev - abonoIngresado) > 0.001) {
          nuevosAbonos =
            abonoIngresado > 0
              ? [{ id: prevAbonos[0]?.id || uid("abn"), fecha: abonoFecha, monto: abonoIngresado }]
              : [];
        }
        const totalAbonado = nuevosAbonos.reduce((a, b) => a + Number(b.monto || 0), 0);
        const restaUsd = Number(Math.max(0, totalVentaNetoUsd - totalAbonado).toFixed(2));

        AppState.ventas[idx] = {
          ...anterior,
          time: document.getElementById("vta-time")?.value || anterior.time,
          clienteId: cli.id,
          clienteNombre: cli.nombreApellidos,
          producto,
          idProducto,
          unidad,
          kilos,
          precioVentaUsd,
          totalVentaNetoUsd,
          abonos: nuevosAbonos,
          restaUsd,
          devolucionKg,
          devolucionNota,
          fotoBase64: OperacionMediaDraft.fotoVentaBase64 || anterior.fotoBase64 || ""
        };
      }
      e.target.reset();
      setModoEdicionVenta(null);
      document.getElementById("vta-abono-fecha").value = hoyISO();
      refrescarTimeEstatico();
      saveState();
      renderTodo();
      calcularVistaVenta();
      return;
    }

    const abonos =
      abonoIngresado > 0 ? [{ id: uid("abn"), fecha: abonoFecha, monto: abonoIngresado }] : [];
    const totalAbonado = abonos.reduce((a, b) => a + Number(b.monto || 0), 0);
    const restaUsd = Number(Math.max(0, totalVentaNetoUsd - totalAbonado).toFixed(2));
    const timeStr = ahoraTimeStr();

    const venta = {
      id: uid("vta"),
      time: timeStr,
      fecha: hoyISO(),
      clienteId: cli.id,
      clienteNombre: cli.nombreApellidos,
      producto,
      idProducto,
      unidad,
      kilos,
      precioVentaUsd,
      totalVentaNetoUsd,
      abonos,
      restaUsd,
      devolucionKg,
      devolucionNota,
      fotoBase64: OperacionMediaDraft.fotoVentaBase64 || "",
      lat: AppState.coords?.lat,
      lng: AppState.coords?.lng
    };

    AppState.ventas.unshift(venta);
    OperacionMediaDraft.fotoVentaBase64 = "";
    e.target.reset();
    document.getElementById("vta-abono-fecha").value = hoyISO();
    refrescarTimeEstatico();
    saveState();
    renderTodo();
    calcularVistaVenta();

    await apiCall({
      action: "registrarVentaYDespacho",
      datos: {
        fecha_hora: ahoraISO(),
        id_orden_despacho: venta.id,
        id_comprador: cli.id,
        nombre_comprador: cli.nombreApellidos,
        variedad: producto,
        kilos: kilosNetos,
        precio_unitario: precioVentaUsd,
        moneda: "USD",
        tasa_cambio: 1,
        monto_cobrado_usd: totalAbonado,
        foto_factura: venta.fotoBase64,
        lat: AppState.coords?.lat,
        lng: AppState.coords?.lng,
        notas: JSON.stringify({
          idProducto,
          unidad,
          kilosBrutos: kilos,
          devolucionKg,
          devolucionNota,
          abonos,
          restaUsd,
          time: timeStr
        })
      }
    });
  });

  document.getElementById("btn-close-modal-abono")?.addEventListener("click", () => {
    document.getElementById("modal-abono-venta")?.classList.add("hidden");
  });

  document.getElementById("form-abono-venta")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ventaId = document.getElementById("abn-venta-id")?.value;
    const monto = Number(document.getElementById("abn-monto")?.value || 0);
    const fecha = document.getElementById("abn-fecha")?.value || hoyISO();

    const venta = AppState.ventas.find((v) => v.id === ventaId);
    if (!venta || monto <= 0) return;

    if (!Array.isArray(venta.abonos)) venta.abonos = [];
    venta.abonos.push({ id: uid("abn"), fecha, monto: Number(monto.toFixed(2)) });

    const abonadoTotal = venta.abonos.reduce((a, b) => a + Number(b.monto || 0), 0);
    venta.restaUsd = Number(Math.max(0, Number(venta.totalVentaNetoUsd || 0) - abonadoTotal).toFixed(2));

    document.getElementById("modal-abono-venta")?.classList.add("hidden");
    saveState();
    renderTodo();

    await apiCall({
      action: "registrarAbono",
      datos: {
        fecha_hora: fecha,
        tipo_movimiento: "cobro_venta",
        id_operacion: venta.id,
        id_contraparte: venta.clienteId,
        moneda: "USD",
        monto_moneda: monto,
        tasa_cambio: 1
      }
    });
  });
}

function abrirModalAbonoVenta(venta) {
  document.getElementById("abn-venta-id").value = venta.id;
  document.getElementById("abn-monto").value = "";
  document.getElementById("abn-fecha").value = hoyISO();
  document.getElementById("modal-abono-contexto").textContent =
    `Cliente: ${venta.clienteNombre} · Total: ${fmtUSD(venta.totalVentaNetoUsd)} · Resta actual: ${fmtUSD(venta.restaUsd)}`;
  document.getElementById("modal-abono-venta")?.classList.remove("hidden");
}

function renderVentas() {
  const tbody = document.getElementById("ventas-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  AppState.ventas.forEach((v) => {
    const abonosLista = Array.isArray(v.abonos) ? v.abonos : [];
    const totalAbonado = abonosLista.reduce((a, b) => a + Number(b.monto || 0), 0);
    const abonosTxt =
      abonosLista.length > 0
        ? abonosLista.map((a) => `${a.fecha}: ${fmtUSD(a.monto)}`).join("<br>")
        : "Sin abonos";

    const devTxt = [
      Number(v.devolucionKg || 0) > 0 ? `Dev: ${fmtMoney(v.devolucionKg)} kg` : "",
      v.devolucionNota ? `Nota: ${v.devolucionNota}` : ""
    ]
      .filter(Boolean)
      .join(" · ") || "—";

    const fotoHtml = v.fotoBase64
      ? `<br><a href="${v.fotoBase64}" target="_blank" rel="noopener">Ver Foto ✓</a>`
      : "";

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${v.time || v.fecha}</strong>${fotoHtml}</td>
      <td><strong>${v.clienteNombre}</strong></td>
      <td><strong>${v.producto}</strong><br><small>ID: ${v.idProducto}</small></td>
      <td><span class="semaforo semaforo-amarillo">${v.unidad}</span> · ${fmtMoney(v.kilos)} kg @ ${fmtUSD(v.precioVentaUsd)}</td>
      <td><strong>${fmtUSD(v.totalVentaNetoUsd)}</strong><br><small>Abonado (${fmtUSD(totalAbonado)}):<br>${abonosTxt}</small></td>
      <td><span class="semaforo ${Number(v.restaUsd || 0) > 0 ? "semaforo-rojo" : "semaforo-verde"}">${fmtUSD(v.restaUsd)}</span></td>
      <td><small>${devTxt}</small></td>
      <td style="display:flex; gap:6px; flex-wrap:wrap;">
        <button type="button" class="btn-secondary btn-abonar-vta">+ Abono</button>
        <button type="button" class="btn-secondary btn-edit-vta">Editar</button>
        <button type="button" class="btn-danger-outline btn-del-vta">Eliminar</button>
      </td>
    `;

    tr.querySelector(".btn-abonar-vta").addEventListener("click", () => abrirModalAbonoVenta(v));
    tr.querySelector(".btn-edit-vta").addEventListener("click", () => setModoEdicionVenta(v));
    tr.querySelector(".btn-del-vta").addEventListener("click", async () => {
      if (confirm("¿Eliminar esta venta?")) {
        if (ventaEditandoId === v.id) setModoEdicionVenta(null);
        AppState.ventas = AppState.ventas.filter((x) => x.id !== v.id);
        saveState();
        renderTodo();
        await apiCall({ action: "eliminarVenta", id: v.id });
      }
    });

    tbody.appendChild(tr);
  });
}

function setModoEdicionGasto(g) {
  const form = document.getElementById("form-gasto");
  const submitBtn = form?.querySelector('button[type="submit"]');
  let cancelBtn = document.getElementById("btn-cancel-edit-gasto");

  if (!g) {
    gastoEditandoId = null;
    if (submitBtn) submitBtn.textContent = "Guardar Gasto";
    cancelBtn?.remove();
    return;
  }

  gastoEditandoId = g.id;
  document.getElementById("gasto-concepto").value = g.concepto || "";
  document.getElementById("gasto-monto").value = g.monto ?? "";
  document.getElementById("gasto-fecha").value = g.fecha || hoyISO();

  if (submitBtn) {
    submitBtn.textContent = "Actualizar Gasto";
    if (!cancelBtn && submitBtn.parentElement) {
      cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.id = "btn-cancel-edit-gasto";
      cancelBtn.className = "btn-ghost full-width";
      cancelBtn.style.marginTop = "6px";
      cancelBtn.textContent = "Cancelar Edición";
      cancelBtn.addEventListener("click", () => {
        form.reset();
        setModoEdicionGasto(null);
        document.getElementById("gasto-fecha").value = hoyISO();
      });
      submitBtn.parentElement.appendChild(cancelBtn);
    }
  }
  document.getElementById("gasto-concepto")?.focus();
}

function initBalanceGastosEvents() {
  document.getElementById("form-gasto")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const concepto = document.getElementById("gasto-concepto").value.trim();
    const monto = Number(document.getElementById("gasto-monto").value);
    const fecha = document.getElementById("gasto-fecha").value || hoyISO();

    if (!concepto || monto <= 0) return;

    if (gastoEditandoId) {
      const idx = AppState.gastos.findIndex((g) => g.id === gastoEditandoId);
      if (idx !== -1) {
        AppState.gastos[idx] = { ...AppState.gastos[idx], concepto, monto, fecha };
      }
      e.target.reset();
      setModoEdicionGasto(null);
      document.getElementById("gasto-fecha").value = hoyISO();
      saveState();
      renderTodo();
      return;
    }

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
  });
}

function renderBalanceYGastos() {
  const totalCompras = AppState.compras.reduce((a, b) => a + Number(b.totalUsd || 0), 0);
  const totalVentas = AppState.ventas.reduce((a, b) => a + Number(b.totalVentaNetoUsd || 0), 0);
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
        <button type="button" class="btn-secondary btn-edit-gasto">Editar</button>
        <button type="button" class="btn-danger-outline btn-del-gasto">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-edit-gasto").addEventListener("click", () => setModoEdicionGasto(g));
    tr.querySelector(".btn-del-gasto").addEventListener("click", async () => {
      if (confirm("¿Eliminar este gasto?")) {
        if (gastoEditandoId === g.id) setModoEdicionGasto(null);
        AppState.gastos = AppState.gastos.filter((x) => x.id !== g.id);
        saveState();
        renderTodo();
        await apiCall({ action: "eliminarGasto", id: g.id });
      }
    });
    tbody.appendChild(tr);
  });
}

function setModoEdicionVehiculo(v) {
  const form = document.getElementById("form-vehiculo");
  const submitBtn = form?.querySelector('button[type="submit"]');
  let cancelBtn = document.getElementById("btn-cancel-edit-veh");

  if (!v) {
    vehiculoEditandoId = null;
    if (submitBtn) submitBtn.textContent = "Guardar Vehículo y Póliza";
    cancelBtn?.remove();
    return;
  }

  vehiculoEditandoId = v.id;
  document.getElementById("veh-placa").value = v.placa || "";
  document.getElementById("veh-marca-modelo").value = v.marcaModelo || "";
  document.getElementById("veh-aseguradora").value = v.aseguradora || "";
  document.getElementById("veh-poliza").value = v.poliza || "";
  document.getElementById("veh-cobertura").value = v.cobertura || "Cobertura Amplia";
  document.getElementById("veh-vencimiento").value = v.vencimiento || hoyISO();
  document.getElementById("veh-km").value = v.km ?? 0;
  document.getElementById("veh-mantenimiento").value = v.mantenimiento || hoyISO();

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

    if (vehiculoEditandoId) {
      const idx = AppState.vehiculos.findIndex((x) => x.id === vehiculoEditandoId);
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
      renderVehiculos();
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
      <td><button type="button" class="btn-secondary btn-edit-veh">Editar</button></td>
    `;
    tr.querySelector(".btn-edit-veh").addEventListener("click", () => setModoEdicionVehiculo(v));
    tbody.appendChild(tr);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initCompraEvents();
  initVentaEvents();
  initBalanceGastosEvents();
  initVehiculosEvents();
});
