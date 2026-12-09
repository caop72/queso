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
        nombre: "Queso Duro",
        unidadesCompra: ["Paño"],
        unidadesVenta: ["Paño", "kg detallados"],
        permiteDetallado: true
      },
      {
        nombre: "Queso Blanco Semiduro",
        unidadesCompra: ["Paño", "Caja"],
        unidadesVenta: ["Paño", "kg detallados", "Piezas"],
        permiteDetallado: true
      },
      {
        nombre: "Queso Guayanés",
        unidadesCompra: ["Paño", "Unidad"],
        unidadesVenta: ["Paño", "kg detallados", "Piezas"],
        permiteDetallado: true
      }
    ];
  }

  if (!Array.isArray(s.unidadesCompraCatalogo) || s.unidadesCompraCatalogo.length === 0) {
    s.unidadesCompraCatalogo = ["Paño", "Caja", "Unidad"];
  }

  if (!Array.isArray(s.unidadesVentaCatalogo) || s.unidadesVentaCatalogo.length === 0) {
    s.unidadesVentaCatalogo = ["Paño", "Piezas", "kg detallados", "Cartón", "Unidades"];
  }

  s.proveedores = Array.isArray(s.proveedores) ? s.proveedores : [];
  s.clientes = Array.isArray(s.clientes) ? s.clientes : [];
  s.compras = Array.isArray(s.compras) ? s.compras : [];
  s.ventas = Array.isArray(s.ventas) ? s.ventas : [];
  s.gastos = Array.isArray(s.gastos) ? s.gastos : [];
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
  const modal =
    document.getElementById("modal-nuevo-rubro") ||
    document.querySelector('[id*="modal"][id*="rubro"]');

  if (modal) {
    modal.classList.remove("hidden");
    modal.style.display = "flex";
    const inputNombre = modal.querySelector('input[type="text"], input:not([type])');
    if (inputNombre) inputNombre.focus();
    return;
  }

  const nombre = prompt("Nombre del nuevo rubro (ej: Queso de Mano):");
  if (!nombre || !nombre.trim()) return;

  const compraTxt = prompt(
    "Unidades de Compra separadas por coma (ej: Paño, Caja):",
    String(nombre).trim().toLowerCase() === "queso duro" ? "Paño" : "Paño, Caja"
  );
  if (compraTxt === null) return;

  const ventaTxt = prompt(
    "Unidades de Venta separadas por coma (ej: Paño, kg detallados, Piezas):",
    "Paño, kg detallados, Piezas"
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

  window._mapaMarkersLayer.clearLayers();
  const puntos = [];

  (AppState.proveedores || []).forEach((p) => {
    if (typeof p.lat === "number" && typeof p.lng === "number") {
      L.marker([p.lat, p.lng])
        .bindPopup(`<strong>Proveedor:</strong> ${p.nombreTienda}<br>Tel: ${p.telefono || "—"}`)
        .addTo(window._mapaMarkersLayer);
      puntos.push([p.lat, p.lng]);
    }
  });

  (AppState.clientes || []).forEach((c) => {
    if (typeof c.lat === "number" && typeof c.lng === "number") {
      L.marker([c.lat, c.lng])
        .bindPopup(`<strong>Cliente:</strong> ${c.nombreApellidos}<br>RIF/CI: ${c.cedula || "—"}`)
        .addTo(window._mapaMarkersLayer);
      puntos.push([c.lat, c.lng]);
    }
  });

  if (puntos.length > 0) {
    window._mapaOperativo.fitBounds(puntos, { padding: [30, 30], maxZoom: 12 });
  }
};

function initFormulariosSecundarios() {
  eliminarBotonesMasProhibidos();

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
          lat: c.gps?.lat ?? c.lat,
          lng: c.gps?.lng ?? c.lng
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
          lat: v.gps?.lat ?? v.lat,
          lng: v.gps?.lng ?? v.lng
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
  if (!CONFIG.API_URL) return;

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

      AppState.proveedores = provs;
      AppState.clientes = clis;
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
    if (typeof renderTodo === "function") renderTodo();
  } catch (_) {}
}

document.addEventListener("DOMContentLoaded", () => {
  asegurarCatalogosBase();
  eliminarBotonesMasProhibidos();
  initFormulariosSecundarios();
  if (typeof renderTodo === "function") {
    renderTodo();
  }
  sincronizarDesdeSheets();
});
