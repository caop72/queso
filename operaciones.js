const OperacionDraft = {
  opPiezas: [],
  fotoBase64: "",
  reclamoPesos: []
};

function getTasaDiaActual() {
  const val = Number(document.getElementById("op-tasa-dia")?.value || AppState.tasaDia || CONFIG.TASA_DEFECTO);
  return val > 0 ? val : CONFIG.TASA_DEFECTO;
}

function getProductoById(id) {
  return (
    AppState.productos.find((p) => p.id === id || p.nombre === id) ||
    AppState.productos[0]
  );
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

function renderFiltroContraparteHistorial() {
  const sel = document.getElementById("op-filtro-contraparte");
  if (!sel) return;

  const prevVal = sel.value || "todos";
  sel.innerHTML = `<option value="todos">Todos (Productor / Comprador)</option>`;

  AppState.personas.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.dataset.nombre = p.nombre;
    opt.textContent = `${p.rol === "comprador" ? "Comprador" : "Productor"}: ${p.nombre}`;
    sel.appendChild(opt);
  });

  if (Array.from(sel.options).some((o) => o.value === prevVal)) {
    sel.value = prevVal;
  }
}

function abrirPestanaProductos() {
  document.querySelector('.nav-btn[data-tab="productos"]')?.click();
  setTimeout(() => {
    document.getElementById("prod-cat-nombre")?.focus();
  }, 100);
}

function renderSelectsProductos() {
  const sel = document.getElementById("op-producto");
  if (sel) {
    const prev = sel.value;
    sel.innerHTML = "";

    AppState.productos.forEach((prod) => {
      const opt = document.createElement("option");
      opt.value = prod.id;
      const und = prod.unidadMedida || (prod.modalidad === "peso_variable" ? "paño" : "unidad");
      opt.textContent = `${prod.nombre} (${und})`;
      sel.appendChild(opt);
    });

    const optPlus = document.createElement("option");
    optPlus.value = "__ADD_NEW__";
    optPlus.textContent = "+ Agregar nuevo producto...";
    sel.appendChild(optPlus);

    if (prev && Array.from(sel.options).some((o) => o.value === prev)) {
      sel.value = prev;
    }
  }

  renderSelectUnidadesMedida();
  ajustarCamposProductoOperacion();
}

function renderSelectUnidadesMedida() {
  const selUnidad = document.getElementById("prod-cat-unidad");
  if (!selUnidad) return;

  const prev = selUnidad.value;
  selUnidad.innerHTML = "";

  AppState.unidadesMedida.forEach((u) => {
    const opt = document.createElement("option");
    opt.value = u;
    opt.textContent = u;
    selUnidad.appendChild(opt);
  });

  if (prev && Array.from(selUnidad.options).some((o) => o.value === prev)) {
    selUnidad.value = prev;
  }
}

function ajustarCamposProductoOperacion() {
  const sel = document.getElementById("op-producto");
  if (sel && sel.value === "__ADD_NEW__") {
    sel.value = AppState.productos[0]?.id || "";
    abrirPestanaProductos();
    return;
  }

  const tipoOp = document.getElementById("op-tipo")?.value || "compra";
  const prod = getProductoById(sel?.value);
  const esPesoVariable = prod && prod.modalidad === "peso_variable";

  const piezasPanel = document.getElementById("op-piezas-panel");
  if (piezasPanel) {
    piezasPanel.style.display = esPesoVariable ? "block" : "none";
  }

  const precioUnitInput = document.getElementById("op-precio-unitario");
  const piezaCompraInput = document.getElementById("op-pieza-precio-compra");
  const piezaVentaInput = document.getElementById("op-pieza-precio-venta");

  const refUsd =
    tipoOp === "compra"
      ? Number(prod?.precioCompraUsd || prod?.precioRef || 0)
      : Number(prod?.precioVentaUsd || prod?.precioRef || 0);

  if (precioUnitInput && refUsd > 0) {
    precioUnitInput.value = refUsd.toFixed(2);
  }
  if (piezaCompraInput && Number(prod?.precioCompraUsd || 0) > 0 && !piezaCompraInput.value) {
    piezaCompraInput.placeholder = `Compra ($ ref: ${Number(prod.precioCompraUsd).toFixed(2)})`;
  }
  if (piezaVentaInput && Number(prod?.precioVentaUsd || 0) > 0 && !piezaVentaInput.value) {
    piezaVentaInput.placeholder = `Venta ($ ref: ${Number(prod.precioVentaUsd).toFixed(2)})`;
  }

  calcularTotalOperacion();
}

function renderChipsPiezasOperacion() {
  const listEl = document.getElementById("op-pesos-list");
  if (!listEl) return;
  listEl.innerHTML = "";

  OperacionDraft.opPiezas.forEach((pz, idx) => {
    const chip = document.createElement("span");
    chip.className = "piece-chip";
    chip.innerHTML = `
      Paño/Pieza #${idx + 1}: ${pz.kg.toFixed(2)} kg · C: $${pz.precioCompraUsd.toFixed(2)} / V: $${pz.precioVentaUsd.toFixed(2)}
      <button type="button" aria-label="Quitar">×</button>
    `;
    chip.querySelector("button").addEventListener("click", () => {
      OperacionDraft.opPiezas.splice(idx, 1);
      renderChipsPiezasOperacion();
      calcularTotalOperacion();
    });
    listEl.appendChild(chip);
  });

  const sumaKg = OperacionDraft.opPiezas.reduce((a, b) => a + b.kg, 0);
  const countEl = document.getElementById("op-aero-count");
  const kgEl = document.getElementById("op-aero-kg");
  if (countEl) countEl.textContent = String(OperacionDraft.opPiezas.length);
  if (kgEl) kgEl.textContent = sumaKg.toFixed(2);
}

function calcularTotalOperacion() {
  const tipoOp = document.getElementById("op-tipo")?.value || "compra";
  const tasa = getTasaDiaActual();
  const precioRefUnit = Number(document.getElementById("op-precio-unitario")?.value || 0);
  const unidades = Number(document.getElementById("op-unidades-fijas")?.value || 0);
  const pesoRecepcionRaw = document.getElementById("op-peso-recepcion")?.value;

  const sumaKgPiezas = OperacionDraft.opPiezas.reduce((a, b) => a + b.kg, 0);
  const pesoEfectivoKg =
    pesoRecepcionRaw !== "" && pesoRecepcionRaw !== undefined && Number(pesoRecepcionRaw) >= 0
      ? Number(pesoRecepcionRaw)
      : sumaKgPiezas;

  const mermaAutoKg =
    sumaKgPiezas > 0 && pesoEfectivoKg < sumaKgPiezas
      ? Number((sumaKgPiezas - pesoEfectivoKg).toFixed(2))
      : 0;

  let totalUsd = 0;

  if (OperacionDraft.opPiezas.length > 0) {
    const factorRecepcion = sumaKgPiezas > 0 ? pesoEfectivoKg / sumaKgPiezas : 1;
    totalUsd = OperacionDraft.opPiezas.reduce((acc, pz) => {
      const kgAjustado = pz.kg * factorRecepcion;
      const precioPieza = tipoOp === "compra" ? pz.precioCompraUsd : pz.precioVentaUsd;
      const precioFinal = precioPieza > 0 ? precioPieza : precioRefUnit;
      return acc + kgAjustado * precioFinal;
    }, 0);
  } else {
    totalUsd = pesoEfectivoKg * precioRefUnit + unidades * precioRefUnit;
  }

  const totalBs = totalUsd * tasa;

  const mermaAutoEl = document.getElementById("op-merma-auto-kg");
  const aeroTotalEl = document.getElementById("op-aero-total");
  const totalBsEl = document.getElementById("op-total-bs");
  const totalUsdEl = document.getElementById("op-total-display");
  const tasaMostradaEl = document.getElementById("op-tasa-mostrada");

  if (mermaAutoEl) mermaAutoEl.textContent = `${mermaAutoKg.toFixed(2)} kg`;
  if (aeroTotalEl) aeroTotalEl.textContent = fmtUSD(totalUsd);
  if (totalBsEl) totalBsEl.textContent = fmtBs(totalBs);
  if (totalUsdEl) totalUsdEl.textContent = fmtUSD(totalUsd);
  if (tasaMostradaEl) tasaMostradaEl.textContent = `${fmtMoney(tasa)} Bs. / $`;

  return {
    totalUsd: Number(totalUsd.toFixed(2)),
    totalBs: Number(totalBs.toFixed(2)),
    tasa,
    sumaKgPiezas: Number(sumaKgPiezas.toFixed(2)),
    pesoEfectivoKg: Number(pesoEfectivoKg.toFixed(2)),
    mermaAutoKg,
    unidades,
    piezas: OperacionDraft.opPiezas.map((p) => ({ ...p }))
  };
}

function initOperacionesEvents() {
  document.getElementById("btn-op-add-producto")?.addEventListener("click", abrirPestanaProductos);

  document.getElementById("op-tipo")?.addEventListener("change", () => {
    renderSelectContraparteOperacion();
    ajustarCamposProductoOperacion();
  });

  document.getElementById("op-producto")?.addEventListener("change", ajustarCamposProductoOperacion);

  document.getElementById("op-tasa-dia")?.addEventListener("input", () => {
    const val = getTasaDiaActual();
    AppState.tasaDia = val;
    saveState();
    calcularTotalOperacion();
  });

  document.getElementById("op-fecha")?.addEventListener("change", actualizarBadgesCapturaAuto);

  ["op-precio-unitario", "op-unidades-fijas", "op-peso-recepcion"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", calcularTotalOperacion);
  });

  document.getElementById("op-foto-input")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      OperacionDraft.fotoBase64 = "";
      actualizarBadgesCapturaAuto();
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      OperacionDraft.fotoBase64 = String(reader.result || "");
      actualizarBadgesCapturaAuto();
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("btn-op-add-peso")?.addEventListener("click", () => {
    const pesoInput = document.getElementById("op-peso-input");
    const compraInput = document.getElementById("op-pieza-precio-compra");
    const ventaInput = document.getElementById("op-pieza-precio-venta");
    const prod = getProductoById(document.getElementById("op-producto")?.value);
    const refUnit = Number(document.getElementById("op-precio-unitario")?.value || 0);

    const kg = parseFloat(pesoInput.value);
    if (isNaN(kg) || kg <= 0) {
      alert("Ingrese un peso válido en kg para la pieza/paño.");
      return;
    }

    const precioCompraUsd =
      compraInput.value !== "" && !isNaN(parseFloat(compraInput.value))
        ? parseFloat(compraInput.value)
        : Number(prod?.precioCompraUsd || refUnit || 0);

    const precioVentaUsd =
      ventaInput.value !== "" && !isNaN(parseFloat(ventaInput.value))
        ? parseFloat(ventaInput.value)
        : Number(prod?.precioVentaUsd || refUnit || 0);

    OperacionDraft.opPiezas.push({
      kg: Number(kg.toFixed(2)),
      precioCompraUsd: Number(precioCompraUsd.toFixed(2)),
      precioVentaUsd: Number(precioVentaUsd.toFixed(2))
    });

    pesoInput.value = "";
    pesoInput.focus();
    renderChipsPiezasOperacion();
    calcularTotalOperacion();
  });

  document.getElementById("btn-op-clear-pesos")?.addEventListener("click", () => {
    OperacionDraft.opPiezas = [];
    renderChipsPiezasOperacion();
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

    if (calc.totalUsd <= 0) {
      alert("Ingrese piezas/paños o unidades con su precio antes de guardar.");
      return;
    }

    const gpsAuto = { ...AppState.gps, ok: true };
    persona.zonaAuto = gpsAuto.zona;
    persona.lat = gpsAuto.lat;
    persona.lng = gpsAuto.lng;

    const kilosTotales = calc.pesoEfectivoKg > 0 ? calc.pesoEfectivoKg : calc.unidades;
    const precioUnitarioUsd =
      kilosTotales > 0 ? Number((calc.totalUsd / kilosTotales).toFixed(4)) : 0;
    const unidadMedida = prod?.unidadMedida || (prod?.modalidad === "peso_variable" ? "paño" : "unidad");

    let mermaGenerada = null;
    if (calc.mermaAutoKg > 0) {
      const costoKg =
        calc.piezas.length > 0
          ? calc.piezas.reduce((a, b) => a + b.precioCompraUsd, 0) / calc.piezas.length
          : Number(prod?.precioCompraUsd || precioUnitarioUsd || 0);
      mermaGenerada = {
        id: uid("mrm"),
        fecha,
        variedad: prod?.nombre || "Queso Duro",
        kilosMerma: calc.mermaAutoKg,
        costoEstimadoUsd: Number((calc.mermaAutoKg * costoKg).toFixed(2)),
        motivo: "diferencia_pesaje"
      };
      AppState.mermas.unshift(mermaGenerada);
    }

    if (tipoOp === "compra") {
      const registro = {
        id: uid("cmp"),
        tipoOp: "compra",
        fecha,
        contraparteId: persona.id,
        contraparteNombre: persona.nombre,
        rolContraparte: "productor",
        productoId: prod?.id || "prod-duro",
        productoNombre: prod?.nombre || "Queso Duro",
        unidadMedida,
        piezas: calc.piezas,
        pesos: calc.piezas.map((p) => p.kg),
        kgTotales: calc.pesoEfectivoKg,
        mermaKg: calc.mermaAutoKg,
        unidades: calc.unidades,
        tasaDia: calc.tasa,
        totalBs: calc.totalBs,
        total: calc.totalUsd,
        fotoUrl: OperacionDraft.fotoBase64 ? "capturada_local" : "",
        gps: gpsAuto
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
          variedad: prod?.nombre || "Queso Duro",
          kilos: kilosTotales,
          precio_unitario: precioUnitarioUsd,
          moneda: "USD",
          tasa_cambio: calc.tasa,
          foto_lote: OperacionDraft.fotoBase64 || "",
          lat: gpsAuto.lat,
          lng: gpsAuto.lng,
          notas: JSON.stringify({
            unidadMedida,
            piezas: calc.piezas,
            pesoRecepcionKg: calc.pesoEfectivoKg,
            mermaKg: calc.mermaAutoKg,
            totalBs: calc.totalBs,
            tasaDia: calc.tasa,
            gps: gpsAuto
          })
        }
      });

      if (mermaGenerada) {
        await apiCall({
          action: "registrarMerma",
          datos: {
            fecha_hora: fecha,
            variedad: mermaGenerada.variedad,
            kilos_merma: mermaGenerada.kilosMerma,
            motivo: "diferencia_pesaje",
            notas: `Merma automática por diferencia de peso en compra de ${persona.nombre} (tasa ${calc.tasa} Bs/$)`
          }
        });
      }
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
        productoId: prod?.id || "prod-duro",
        productoNombre: prod?.nombre || "Queso Duro",
        unidadMedida,
        piezas: calc.piezas,
        pesos: calc.piezas.map((p) => p.kg),
        kgTotales: calc.pesoEfectivoKg,
        mermaKg: calc.mermaAutoKg,
        unidades: calc.unidades,
        tasaDia: calc.tasa,
        totalBs: calc.totalBs,
        total: calc.totalUsd,
        fotoUrl: OperacionDraft.fotoBase64 ? "capturada_local" : "",
        gps: gpsAuto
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
          variedad: prod?.nombre || "Queso Duro",
          kilos: kilosTotales,
          precio_unitario: precioUnitarioUsd,
          moneda: "USD",
          tasa_cambio: calc.tasa,
          foto_factura: OperacionDraft.fotoBase64 || "",
          lat: gpsAuto.lat,
          lng: gpsAuto.lng,
          notas: JSON.stringify({
            unidadMedida,
            piezas: calc.piezas,
            pesoRecepcionKg: calc.pesoEfectivoKg,
            mermaKg: calc.mermaAutoKg,
            totalBs: calc.totalBs,
            tasaDia: calc.tasa,
            gps: gpsAuto
          })
        }
      });

      if (mermaGenerada) {
        await apiCall({
          action: "registrarMerma",
          datos: {
            fecha_hora: fecha,
            variedad: mermaGenerada.variedad,
            kilos_merma: mermaGenerada.kilosMerma,
            motivo: "diferencia_pesaje",
            id_referencia: orden,
            notas: `Merma automática por diferencia de peso en despacho ${orden} (tasa ${calc.tasa} Bs/$)`
          }
        });
      }
    }

    await sincronizarTodo();

    OperacionDraft.opPiezas = [];
    OperacionDraft.fotoBase64 = "";
    const fotoInput = document.getElementById("op-foto-input");
    if (fotoInput) fotoInput.value = "";
    const pesoRecep = document.getElementById("op-peso-recepcion");
    if (pesoRecep) pesoRecep.value = "";
    const ordenInput = document.getElementById("op-orden");
    if (ordenInput) ordenInput.value = "";
    const undInput = document.getElementById("op-unidades-fijas");
    if (undInput) undInput.value = "0";

    renderChipsPiezasOperacion();
    actualizarBadgesCapturaAuto();
    calcularTotalOperacion();
  });

  document.getElementById("btn-filtrar-op")?.addEventListener("click", renderOperaciones);
  document.getElementById("op-filtro-contraparte")?.addEventListener("change", renderOperaciones);
  document.getElementById("op-filtro-tipo")?.addEventListener("change", renderOperaciones);
  document.getElementById("btn-limpiar-filtro-op")?.addEventListener("click", () => {
    document.getElementById("op-filtro-tipo").value = "todos";
    document.getElementById("op-filtro-contraparte").value = "todos";
    document.getElementById("op-desde").value = "";
    document.getElementById("op-hasta").value = "";
    renderOperaciones();
  });
}

function renderOperaciones() {
  const tbody = document.getElementById("operaciones-tbody");
  if (!tbody) return;

  const filtroTipo = document.getElementById("op-filtro-tipo")?.value || "todos";
  const filtroContraparte = document.getElementById("op-filtro-contraparte")?.value || "todos";
  const desde = document.getElementById("op-desde")?.value || "";
  const hasta = document.getElementById("op-hasta")?.value || "";

  const combinadas = [
    ...AppState.compras.map((c) => ({ ...c, tipoOp: "compra" })),
    ...AppState.ventas.map((v) => ({ ...v, tipoOp: "venta" }))
  ].filter((item) => {
    if (filtroTipo !== "todos" && item.tipoOp !== filtroTipo) return false;
    if (filtroContraparte !== "todos" && item.contraparteId !== filtroContraparte) return false;
    if (desde && item.fecha < desde) return false;
    if (hasta && item.fecha > hasta) return false;
    return true;
  });

  combinadas.sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));

  tbody.innerHTML = "";
  combinadas.forEach((item) => {
    const esVenta = item.tipoOp === "venta";
    const refTexto = esVenta ? `Venta · ${item.ordenDespacho || "OD"}` : "Compra";
    const tasaItem = Number(item.tasaDia || AppState.tasaDia || CONFIG.TASA_DEFECTO);
    const totalUsd = Number(item.total || 0);
    const totalBs = Number(item.totalBs || totalUsd * tasaItem);

    let detallePiezas = "";
    if (Array.isArray(item.piezas) && item.piezas.length > 0) {
      detallePiezas = item.piezas
        .map(
          (pz, i) =>
            `#${i + 1}: ${Number(pz.kg || 0).toFixed(2)}kg (C: $${Number(pz.precioCompraUsd || 0).toFixed(2)} / V: $${Number(pz.precioVentaUsd || 0).toFixed(2)})`
        )
        .join("<br>");
    } else if (Number(item.kgTotales || 0) > 0) {
      detallePiezas = `${Number(item.kgTotales).toFixed(2)} kg`;
    } else if (Number(item.unidades || 0) > 0) {
      detallePiezas = `${item.unidades} und.`;
    } else {
      detallePiezas = "—";
    }

    const mermaHtml =
      Number(item.mermaKg || 0) > 0
        ? `<br><span class="semaforo semaforo-rojo">Merma: ${Number(item.mermaKg).toFixed(2)} kg</span>`
        : "";

    const gpsTxt = item.gps?.zona || AppState.gps.zona;
    const fotoTxt = item.fotoUrl ? " · Foto ✓" : "";

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${item.fecha || "—"}</strong><br><small>${gpsTxt}${fotoTxt}</small></td>
      <td><span class="semaforo ${esVenta ? "semaforo-verde" : "semaforo-amarillo"}">${refTexto}</span></td>
      <td><strong>${item.contraparteNombre}</strong><br><small>${esVenta ? "Comprador" : "Productor"}</small></td>
      <td>${item.productoNombre}<br><small>Unidad: ${item.unidadMedida || "paño"}</small></td>
      <td><small>${detallePiezas}</small>${mermaHtml}</td>
      <td>
        <strong>${fmtBs(totalBs)}</strong> · <strong>${fmtUSD(totalUsd)}</strong><br>
        <small>Tasa día: ${fmtMoney(tasaItem)} Bs./$</small>
      </td>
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

function initProductosCatalogoEvents() {
  const tasaInput = document.getElementById("prod-tasa-referencia");
  const compraUsd = document.getElementById("prod-cat-compra-usd");
  const compraBs = document.getElementById("prod-cat-compra-bs");
  const ventaUsd = document.getElementById("prod-cat-venta-usd");
  const ventaBs = document.getElementById("prod-cat-venta-bs");

  const getTasaProd = () => {
    const t = Number(tasaInput?.value || AppState.tasaDia || CONFIG.TASA_DEFECTO);
    return t > 0 ? t : CONFIG.TASA_DEFECTO;
  };

  const actualizarVistaPreviaProducto = () => {
    const t = getTasaProd();
    const vUsd = Number(ventaUsd?.value || 0);
    const vBs = Number(ventaBs?.value || 0);
    const prevBs = document.getElementById("prod-preview-venta-bs");
    const prevUsd = document.getElementById("prod-preview-venta-usd");
    const tasaMostrada = document.getElementById("prod-tasa-mostrada");

    if (prevBs) prevBs.textContent = fmtBs(vBs > 0 ? vBs : vUsd * t);
    if (prevUsd) prevUsd.textContent = fmtUSD(vUsd > 0 ? vUsd : vBs / t);
    if (tasaMostrada) tasaMostrada.textContent = `${fmtMoney(t)} Bs. / $`;
  };

  compraUsd?.addEventListener("input", () => {
    const t = getTasaProd();
    if (compraBs) compraBs.value = (Number(compraUsd.value || 0) * t).toFixed(2);
  });

  compraBs?.addEventListener("input", () => {
    const t = getTasaProd();
    if (compraUsd) compraUsd.value = (Number(compraBs.value || 0) / t).toFixed(2);
  });

  ventaUsd?.addEventListener("input", () => {
    const t = getTasaProd();
    if (ventaBs) ventaBs.value = (Number(ventaUsd.value || 0) * t).toFixed(2);
    actualizarVistaPreviaProducto();
  });

  ventaBs?.addEventListener("input", () => {
    const t = getTasaProd();
    if (ventaUsd) ventaUsd.value = (Number(ventaBs.value || 0) / t).toFixed(2);
    actualizarVistaPreviaProducto();
  });

  tasaInput?.addEventListener("input", () => {
    const t = getTasaProd();
    if (compraUsd && Number(compraUsd.value || 0) > 0 && compraBs) {
      compraBs.value = (Number(compraUsd.value) * t).toFixed(2);
    }
    if (ventaUsd && Number(ventaUsd.value || 0) > 0 && ventaBs) {
      ventaBs.value = (Number(ventaUsd.value) * t).toFixed(2);
    }
    actualizarVistaPreviaProducto();
    renderCatalogoProductos();
  });

  document.getElementById("btn-add-unidad-medida")?.addEventListener("click", () => {
    const nuevaUnidad = prompt("Ingrese la nueva unidad de medida (ej: bandeja, cesta, arroba, paño):");
    if (!nuevaUnidad) return;
    const limpia = nuevaUnidad.trim().toLowerCase();
    if (!limpia) return;
    if (!AppState.unidadesMedida.includes(limpia)) {
      AppState.unidadesMedida.push(limpia);
      saveState();
    }
    renderSelectUnidadesMedida();
    const selUnd = document.getElementById("prod-cat-unidad");
    if (selUnd) selUnd.value = limpia;
  });

  document.getElementById("form-producto-catalog")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const nombre = document.getElementById("prod-cat-nombre").value.trim();
    const modalidad = document.getElementById("prod-cat-modalidad").value;
    const unidadMedida = document.getElementById("prod-cat-unidad").value || "paño";
    const t = getTasaProd();

    let pCompraUsd = Number(compraUsd?.value || 0);
    let pVentaUsd = Number(ventaUsd?.value || 0);
    const pCompraBs = Number(compraBs?.value || 0);
    const pVentaBs = Number(ventaBs?.value || 0);

    if (pCompraUsd <= 0 && pCompraBs > 0) pCompraUsd = Number((pCompraBs / t).toFixed(2));
    if (pVentaUsd <= 0 && pVentaBs > 0) pVentaUsd = Number((pVentaBs / t).toFixed(2));

    if (!nombre) return;

    AppState.productos.push({
      id: uid("prod"),
      nombre,
      modalidad,
      unidadMedida,
      precioCompraUsd: Number(pCompraUsd.toFixed(2)),
      precioVentaUsd: Number(pVentaUsd.toFixed(2)),
      tasaReferencia: t
    });

    e.target.reset();
    if (tasaInput) tasaInput.value = String(t);
    saveState();
    renderSelectsProductos();
    renderCatalogoProductos();
    actualizarVistaPreviaProducto();
  });

  actualizarVistaPreviaProducto();
}

function renderCatalogoProductos() {
  const tbody = document.getElementById("productos-catalog-tbody");
  if (!tbody) return;

  const tasaActiva = Number(
    document.getElementById("prod-tasa-referencia")?.value || AppState.tasaDia || CONFIG.TASA_DEFECTO
  );

  tbody.innerHTML = "";
  AppState.productos.forEach((p) => {
    const t = Number(p.tasaReferencia || tasaActiva);
    const cUsd = Number(p.precioCompraUsd || p.precioRef || 0);
    const vUsd = Number(p.precioVentaUsd || p.precioRef || 0);
    const cBs = cUsd * t;
    const vBs = vUsd * t;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${p.nombre}</strong></td>
      <td>${p.modalidad === "peso_variable" ? "Por Pieza / Paño (kg)" : "Unidad Estándar"}</td>
      <td><span class="semaforo semaforo-amarillo">${p.unidadMedida || "paño"}</span></td>
      <td><strong>${fmtBs(cBs)}</strong> · <strong>${fmtUSD(cUsd)}</strong></td>
      <td><strong>${fmtBs(vBs)}</strong> · <strong>${fmtUSD(vUsd)}</strong></td>
      <td>${fmtMoney(t)} Bs. / $</td>
    `;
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
        tasa_cambio: getTasaDiaActual()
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
        ? topProd.map(([nom, tot]) => `<li><strong>${nom}</strong> — ${fmtUSD(tot)}</li>`).join("")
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
        ? topComp.map(([nom, tot]) => `<li><strong>${nom}</strong> — ${fmtUSD(tot)}</li>`).join("")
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
      <td><strong>${fmtUSD(g.monto)}</strong></td>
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
  initProductosCatalogoEvents();
  initGastosEvents();
  initPersonasEvents();
  initVehiculosEvents();
});
