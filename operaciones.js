const OperacionMediaDraft = {
  fotoVentaBase64: ""
};

let compraEditandoId = null;
let ventaEditandoId = null;
let gastoEditandoId = null;
let vehiculoEditandoId = null;

const PIN_DEFECTO = "1234";

if (!window.AppState || typeof window.AppState !== "object") {
  window.AppState = {
    pinAcceso: PIN_DEFECTO,
    tasaCambio: 1,
    coords: { lat: 9.9115, lng: -67.3536 },
    catalogoMercancia: [
      {
        nombre: "Queso Duro",
        unidadesCompra: ["Paño"],
        unidadesVenta: ["Paño", "kg detallados"],
        permiteDetallado: true
      }
    ],
    unidadesCompraCatalogo: ["Paño", "Caja", "Unidad"],
    unidadesVentaCatalogo: ["Paño", "Piezas", "kg detallados", "Cartón", "Unidades"],
    proveedores: [],
    compras: [],
    clientes: [],
    ventas: [],
    gastos: [],
    reclamos: [],
    vehiculos: [],
    mensajes: []
  };
}

if (typeof window.saveState !== "function") {
  window.saveState = function saveState() {
    try {
      localStorage.setItem("queso_mediador_state_v1", JSON.stringify(window.AppState));
    } catch (err) {
      console.warn("No se pudo guardar el estado en localStorage:", err);
    }
  };
}

if (typeof window.loadState !== "function") {
  window.loadState = function loadState() {
    try {
      const raw = localStorage.getItem("queso_mediador_state_v1");
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        window.AppState = {
          ...window.AppState,
          ...parsed,
          catalogoMercancia: Array.isArray(parsed.catalogoMercancia) && parsed.catalogoMercancia.length > 0
            ? parsed.catalogoMercancia
            : window.AppState.catalogoMercancia,
          unidadesCompraCatalogo: Array.isArray(parsed.unidadesCompraCatalogo) && parsed.unidadesCompraCatalogo.length > 0
            ? parsed.unidadesCompraCatalogo
            : window.AppState.unidadesCompraCatalogo,
          unidadesVentaCatalogo: Array.isArray(parsed.unidadesVentaCatalogo) && parsed.unidadesVentaCatalogo.length > 0
            ? parsed.unidadesVentaCatalogo
            : window.AppState.unidadesVentaCatalogo,
          proveedores: Array.isArray(parsed.proveedores) ? parsed.proveedores : [],
          compras: Array.isArray(parsed.compras) ? parsed.compras : [],
          clientes: Array.isArray(parsed.clientes) ? parsed.clientes : [],
          ventas: Array.isArray(parsed.ventas) ? parsed.ventas : [],
          gastos: Array.isArray(parsed.gastos) ? parsed.gastos : [],
          reclamos: Array.isArray(parsed.reclamos) ? parsed.reclamos : [],
          vehiculos: Array.isArray(parsed.vehiculos) ? parsed.vehiculos : [],
          mensajes: Array.isArray(parsed.mensajes) ? parsed.mensajes : []
        };
      }
    } catch (err) {
      console.warn("No se pudo leer el estado guardado:", err);
    }
  };
}

if (typeof window.apiCall !== "function") {
  window.apiCall = async function apiCall(payload) {
    if (typeof window.backendRequest === "function") {
      return await window.backendRequest(payload);
    }
    return { ok: true, localOnly: true, action: payload?.action || "" };
  };
}

if (typeof window.uid !== "function") {
  window.uid = function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  };
}

if (typeof window.hoyISO !== "function") {
  window.hoyISO = function hoyISO() {
    return new Date().toISOString().slice(0, 10);
  };
}

if (typeof window.ahoraISO !== "function") {
  window.ahoraISO = function ahoraISO() {
    return new Date().toISOString();
  };
}

if (typeof window.ahoraTimeStr !== "function") {
  window.ahoraTimeStr = function ahoraTimeStr() {
    const d = new Date();
    const fecha = d.toLocaleDateString("es-VE");
    const hora = d.toLocaleTimeString("es-VE", { hour: "2-digit", minute: "2-digit" });
    return `${fecha} ${hora}`;
  };
}

if (typeof window.fmtMoney !== "function") {
  window.fmtMoney = function fmtMoney(val) {
    const num = Number(val || 0);
    return (Number.isFinite(num) ? num : 0).toLocaleString("es-VE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };
}

if (typeof window.fmtUSD !== "function") {
  window.fmtUSD = function fmtUSD(val) {
    return `$${fmtMoney(val)}`;
  };
}

if (typeof window.getNombresRubrosMercancia !== "function") {
  window.getNombresRubrosMercancia = function getNombresRubrosMercancia() {
    const lista = Array.isArray(window.AppState?.catalogoMercancia)
      ? window.AppState.catalogoMercancia.map((r) => r.nombre).filter(Boolean)
      : [];
    return lista.length > 0 ? lista : ["Queso Duro"];
  };
}

if (typeof window.getConfigRubro !== "function") {
  window.getConfigRubro = function getConfigRubro(nombreProducto) {
    const limpio = String(nombreProducto || "").trim().toLowerCase();
    const encontrado = (window.AppState?.catalogoMercancia || []).find(
      (r) => String(r.nombre || "").trim().toLowerCase() === limpio
    );
    if (encontrado) {
      if (limpio === "queso duro") {
        return {
          ...encontrado,
          unidadesCompra: ["Paño"],
          permiteDetallado: true
        };
      }
      return encontrado;
    }
    if (limpio === "queso duro") {
      return {
        nombre: "Queso Duro",
        unidadesCompra: ["Paño"],
        unidadesVenta: ["Paño", "kg detallados"],
        permiteDetallado: true
      };
    }
    return {
      nombre: nombreProducto || "General",
      unidadesCompra: [...(window.AppState?.unidadesCompraCatalogo || ["Paño"])],
      unidadesVenta: [...(window.AppState?.unidadesVentaCatalogo || ["Paño", "kg detallados"])],
      permiteDetallado: true
    };
  };
}

if (typeof window.refrescarTimeEstatico !== "function") {
  window.refrescarTimeEstatico = function refrescarTimeEstatico() {
    const stamp = ahoraTimeStr();
    const cmpTime = document.getElementById("cmp-time");
    const vtaTime = document.getElementById("vta-time");
    const cmpBadge = document.getElementById("compra-time-badge");
    const vtaBadge = document.getElementById("venta-time-badge");
    if (cmpTime && !compraEditandoId) cmpTime.value = stamp;
    if (vtaTime && !ventaEditandoId) vtaTime.value = stamp;
    if (cmpBadge) cmpBadge.textContent = `Time: ${stamp}`;
    if (vtaBadge) vtaBadge.textContent = `Time: ${stamp}`;
  };
}

function obtenerPinConfigurado() {
  const pin = String(window.AppState?.pinAcceso || PIN_DEFECTO).trim();
  return /^\d{4}$/.test(pin) ? pin : PIN_DEFECTO;
}

function mostrarEstadoLogin(mensaje, esError = false) {
  const statusEl = document.getElementById("login-status");
  if (!statusEl) return;
  statusEl.textContent = mensaje;
  statusEl.style.color = esError ? "var(--danger, #b42318)" : "var(--ok, #067647)";
}

function desbloquearApp() {
  const loginScreen = document.getElementById("login-screen");
  const appShell = document.getElementById("app-shell");
  const pinInput = document.getElementById("pin-input");

  if (pinInput) pinInput.value = "";
  mostrarEstadoLogin("");
  loginScreen?.classList.add("hidden");
  appShell?.classList.remove("hidden");

  refrescarTimeEstatico();
  renderTodo();
  calcularVistaCompra();
  calcularVistaVenta();
}

function bloquearApp() {
  const loginScreen = document.getElementById("login-screen");
  const appShell = document.getElementById("app-shell");
  const pinInput = document.getElementById("pin-input");
  const sidebar = document.getElementById("sidebar");

  sidebar?.classList.remove("open");
  appShell?.classList.add("hidden");
  loginScreen?.classList.remove("hidden");
  if (pinInput) {
    pinInput.value = "";
    pinInput.focus();
  }
  mostrarEstadoLogin("");
}

function validarAccesoPin() {
  const pinInput = document.getElementById("pin-input");
  const ingresado = String(pinInput?.value || "").replace(/\D/g, "").slice(0, 4);
  if (pinInput) pinInput.value = ingresado;

  if (ingresado.length < 4) {
    mostrarEstadoLogin("Ingrese los 4 dígitos del PIN.", true);
    pinInput?.focus();
    return;
  }

  const pinValido = obtenerPinConfigurado();
  if (ingresado === pinValido) {
    desbloquearApp();
  } else {
    mostrarEstadoLogin("PIN incorrecto. Intente nuevamente.", true);
    if (pinInput) {
      pinInput.value = "";
      pinInput.focus();
    }
  }
}

function initLoginYNAvegacion() {
  const pinInput = document.getElementById("pin-input");

  document.querySelectorAll(".keypad .key-btn[data-key]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!pinInput) return;
      const digito = String(btn.getAttribute("data-key") || "").replace(/\D/g, "");
      if (!digito) return;
      if (pinInput.value.length < 4) {
        pinInput.value = `${pinInput.value}${digito}`;
        mostrarEstadoLogin("");
      }
    });
  });

  document.getElementById("btn-clear-pin")?.addEventListener("click", () => {
    if (!pinInput) return;
    pinInput.value = "";
    mostrarEstadoLogin("");
    pinInput.focus();
  });

  document.getElementById("btn-login")?.addEventListener("click", (e) => {
    e.preventDefault();
    validarAccesoPin();
  });

  pinInput?.addEventListener("input", () => {
    pinInput.value = pinInput.value.replace(/\D/g, "").slice(0, 4);
    mostrarEstadoLogin("");
  });

  pinInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      validarAccesoPin();
    }
  });

  document.getElementById("btn-lock-app")?.addEventListener("click", () => {
    bloquearApp();
  });

  const toggleBtn = document.getElementById("btn-toggle-nav");
  const sidebar = document.getElementById("sidebar");
  toggleBtn?.addEventListener("click", () => {
    sidebar?.classList.toggle("open");
  });

  document.querySelectorAll(".nav-list .nav-btn[data-tab]").forEach((navBtn) => {
    navBtn.addEventListener("click", () => {
      const tabKey = navBtn.getAttribute("data-tab");
      if (!tabKey) return;

      document.querySelectorAll(".nav-list .nav-btn[data-tab]").forEach((b) => {
        b.classList.toggle("active", b === navBtn);
      });

      document.querySelectorAll(".tab-panel").forEach((panel) => {
        panel.classList.toggle("active", panel.id === `tab-${tabKey}`);
      });

      const titleEl = document.getElementById("active-section-title");
      if (titleEl) {
        titleEl.textContent = navBtn.textContent.trim();
      }

      sidebar?.classList.remove("open");
      refrescarTimeEstatico();

      if (tabKey === "mapa" && window._mapaOperativo && typeof window._mapaOperativo.invalidateSize === "function") {
        setTimeout(() => window._mapaOperativo.invalidateSize(), 120);
      }
    });
  });
}

function obtenerTasaCongelada() {
  const tasaActual = Number(
    window.AppState?.tasaCambio ??
    window.AppState?.tasaBcv ??
    window.AppState?.tasa ??
    1
  );
  return Number.isFinite(tasaActual) && tasaActual > 0 ? Number(tasaActual.toFixed(4)) : 1;
}

function calcularMermaRealProducto(nombreProducto) {
  const prod = String(nombreProducto || "").trim().toLowerCase();
  if (!prod) return 0;

  const totalMerma = (AppState.ventas || [])
    .filter((v) => String(v.producto || "").trim().toLowerCase() === prod)
    .reduce((acc, v) => acc + Math.max(0, Number(v.mermaRealKg ?? v.devolucionKg ?? 0)), 0);

  return Number(totalMerma.toFixed(2));
}

function calcularExistenciaRealProducto(nombreProducto) {
  const prod = String(nombreProducto || "").trim().toLowerCase();
  if (!prod) return 0;

  const compradoKg = (AppState.compras || [])
    .filter((c) => String(c.producto || "").trim().toLowerCase() === prod)
    .reduce((acc, c) => acc + Math.max(0, Number(c.kgTotales ?? c.cantidad ?? 0)), 0);

  const vendidoNetoKg = (AppState.ventas || [])
    .filter((v) => String(v.producto || "").trim().toLowerCase() === prod)
    .reduce((acc, v) => {
      const brutos = Math.max(0, Number(v.kilos || 0));
      const dev = Math.max(0, Number(v.mermaRealKg ?? v.devolucionKg ?? 0));
      const netos = v.kilosNetos !== undefined
        ? Math.max(0, Number(v.kilosNetos || 0))
        : Math.max(0, brutos - dev);
      return acc + netos;
    }, 0);

  return Number((compradoKg - vendidoNetoKg).toFixed(2));
}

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
  const esQuesoDuro = String(nombreProducto || "").trim().toLowerCase() === "queso duro";
  const prev = esQuesoDuro ? "Paño" : (unidadPreferida || selUnidad.value);
  const cfg = getConfigRubro(nombreProducto);
  const unidades = esQuesoDuro
    ? ["Paño"]
    : (Array.isArray(cfg.unidadesCompra) && cfg.unidadesCompra.length > 0
      ? [...cfg.unidadesCompra]
      : [...AppState.unidadesCompraCatalogo]);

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
    if (String(prodActual || "").trim().toLowerCase() === "queso duro") {
      alert('Para "Queso Duro" la única unidad de compra permitida es "Paño".');
      actualizarUnidadesCompraPorProducto(prodActual, "Paño");
      return;
    }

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
    const esQuesoDuro = String(producto || "").trim().toLowerCase() === "queso duro";
    const unidad = esQuesoDuro ? "Paño" : (document.getElementById("cmp-unidad")?.value || "Paño");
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
    const tasaCongelada = obtenerTasaCongelada();
    const totalBs = Number((totalUsd * tasaCongelada).toFixed(2));

    if (compraEditandoId) {
      const idx = AppState.compras.findIndex((c) => c.id === compraEditandoId);
      if (idx !== -1) {
        const anterior = AppState.compras[idx];
        const tasaFija = anterior.tasaCambio ?? tasaCongelada;
        const idempotencyKey = anterior.idempotencyKey || anterior.id;
        const compraActualizada = {
          ...anterior,
          idempotencyKey,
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
          totalUsd,
          tasaCambio: tasaFija,
          totalBs: Number((totalUsd * tasaFija).toFixed(2))
        };
        AppState.compras[idx] = compraActualizada;

        e.target.reset();
        setModoEdicionCompra(null);
        refrescarTimeEstatico();
        saveState();
        renderTodo();
        calcularVistaCompra();

        await apiCall({
          action: "actualizarCompra",
          idempotency_key: `${idempotencyKey}_edit_${Date.now()}`,
          datos: {
            id_compra: compraActualizada.id,
            idempotency_key: idempotencyKey,
            fecha_hora: ahoraISO(),
            id_productor: prov.id,
            nombre_productor: prov.nombreTienda,
            variedad: producto,
            kilos: kgTotales,
            precio_unitario: precioCompraUsd,
            moneda: "USD",
            tasa_cambio: tasaFija,
            monto_bs: compraActualizada.totalBs,
            lat: compraActualizada.lat ?? AppState.coords?.lat,
            lng: compraActualizada.lng ?? AppState.coords?.lng,
            notas: JSON.stringify({
              id_lote_producto: compraActualizada.id,
              idempotencyKey,
              unidad,
              cantidad,
              kgPorPano,
              kgTotales,
              tasaCambio: tasaFija,
              totalBs: compraActualizada.totalBs,
              time: compraActualizada.time,
              ubicacion: ubicacionStr
            })
          }
        });
      }
      return;
    }

    const timeStr = ahoraTimeStr();
    const compraId = uid("lot");
    if (AppState.compras.some((c) => c.id === compraId || c.idempotencyKey === compraId)) return;

    const compra = {
      id: compraId,
      idempotencyKey: compraId,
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
      totalUsd,
      tasaCambio: tasaCongelada,
      totalBs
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
      idempotency_key: compra.idempotencyKey,
      datos: {
        id_compra: compra.id,
        idempotency_key: compra.idempotencyKey,
        fecha_hora: ahoraISO(),
        id_productor: prov.id,
        nombre_productor: prov.nombreTienda,
        variedad: producto,
        kilos: kgTotales,
        precio_unitario: precioCompraUsd,
        moneda: "USD",
        tasa_cambio: tasaCongelada,
        monto_bs: totalBs,
        lat: AppState.coords?.lat,
        lng: AppState.coords?.lng,
        notas: JSON.stringify({
          id_lote_producto: compra.id,
          idempotencyKey: compra.idempotencyKey,
          unidad,
          cantidad,
          kgPorPano,
          kgTotales,
          tasaCambio: tasaCongelada,
          totalBs,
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
      if (!confirm("¿Eliminar esta compra?")) return;

      const idxRespaldo = AppState.compras.findIndex((x) => x.id === c.id);
      const respaldo = idxRespaldo !== -1 ? AppState.compras[idxRespaldo] : null;
      const eraEdicionActiva = compraEditandoId === c.id;

      if (eraEdicionActiva) {
        document.getElementById("form-compra")?.reset();
        setModoEdicionCompra(null);
        refrescarTimeEstatico();
        calcularVistaCompra();
      }

      AppState.compras = AppState.compras.filter((x) => x.id !== c.id);
      saveState();
      renderTodo();

      try {
        await apiCall({ action: "eliminarCompra", id: c.id });
      } catch (err) {
        if (respaldo) {
          AppState.compras.splice(Math.min(idxRespaldo, AppState.compras.length), 0, respaldo);
          saveState();
          renderTodo();
        }
        alert("No se pudo sincronizar la eliminación de la compra. Se restauró el registro.");
      }
    });
    tbody.appendChild(tr);
  });
}

function agregarAbonoAVentaSinDuplicar(venta, monto, fecha, refId = null, tasaCongelada = null) {
  const montoNum = Number(Number(monto || 0).toFixed(2));
  const saldoPendiente = Number(Number(venta?.restaUsd ?? venta?.totalVentaNetoUsd ?? 0).toFixed(2));
  if (!venta || !Number.isFinite(montoNum) || montoNum <= 0 || saldoPendiente <= 0 || montoNum > saldoPendiente) {
    return { ok: false, abonadoTotal: 0, restaUsd: saldoPendiente };
  }

  if (!Array.isArray(venta.abonos)) {
    venta.abonos = [];
  }

  if (refId && venta.abonos.some((a) => a.id === refId || a.idempotencyKey === refId)) {
    const abonadoTotal = Number(
      venta.abonos.reduce((acc, a) => acc + Number(a.monto || 0), 0).toFixed(2)
    );
    venta.restaUsd = Number(Math.max(0, Number(venta.totalVentaNetoUsd || 0) - abonadoTotal).toFixed(2));
    return { ok: false, duplicado: true, abonadoTotal, restaUsd: venta.restaUsd };
  }

  const abonoId = refId || uid("abn");
  const tasaAbono = tasaCongelada ?? venta.tasaCambio ?? obtenerTasaCongelada();
  venta.abonos.push({
    id: abonoId,
    idempotencyKey: abonoId,
    fecha: fecha || hoyISO(),
    monto: montoNum,
    tasaCambio: tasaAbono,
    montoBs: Number((montoNum * tasaAbono).toFixed(2))
  });

  const abonadoTotal = Number(
    venta.abonos.reduce((acc, a) => acc + Number(a.monto || 0), 0).toFixed(2)
  );
  venta.restaUsd = Number(Math.max(0, Number(venta.totalVentaNetoUsd || 0) - abonadoTotal).toFixed(2));

  return { ok: true, idAbono: abonoId, abonadoTotal, restaUsd: venta.restaUsd, tasaCambio: tasaAbono };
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
    const mermaRealKg = Number(devolucionKg.toFixed(2));
    const totalVentaNetoUsd = Number((kilosNetos * precioVentaUsd).toFixed(2));
    const tasaCongelada = obtenerTasaCongelada();

    if (abonoIngresado > totalVentaNetoUsd) {
      alert(`El abono (${fmtUSD(abonoIngresado)}) no puede superar el total neto de la venta (${fmtUSD(totalVentaNetoUsd)}).`);
      return;
    }

    if (ventaEditandoId) {
      const idx = AppState.ventas.findIndex((v) => v.id === ventaEditandoId);
      if (idx !== -1) {
        const anterior = AppState.ventas[idx];
        const tasaFija = anterior.tasaCambio ?? tasaCongelada;
        const idempotencyKey = anterior.idempotencyKey || anterior.id;
        const prevAbonos = Array.isArray(anterior.abonos) ? anterior.abonos : [];
        const sumaPrev = prevAbonos.reduce((a, b) => a + Number(b.monto || 0), 0);
        let nuevosAbonos = prevAbonos;
        if (Math.abs(sumaPrev - abonoIngresado) > 0.001) {
          const montoFijo = Number(abonoIngresado.toFixed(2));
          const abonoId = prevAbonos[0]?.id || uid("abn");
          nuevosAbonos =
            montoFijo > 0
              ? [{
                  id: abonoId,
                  idempotencyKey: prevAbonos[0]?.idempotencyKey || abonoId,
                  fecha: abonoFecha,
                  monto: montoFijo,
                  tasaCambio: prevAbonos[0]?.tasaCambio ?? tasaFija,
                  montoBs: Number((montoFijo * (prevAbonos[0]?.tasaCambio ?? tasaFija)).toFixed(2))
                }]
              : [];
        }
        const totalAbonado = Number(
          nuevosAbonos.reduce((a, b) => a + Number(b.monto || 0), 0).toFixed(2)
        );
        const restaUsd = Number(Math.max(0, totalVentaNetoUsd - totalAbonado).toFixed(2));
        const ventaActualizada = {
          ...anterior,
          idempotencyKey,
          time: document.getElementById("vta-time")?.value || anterior.time,
          clienteId: cli.id,
          clienteNombre: cli.nombreApellidos,
          producto,
          idProducto,
          unidad,
          kilos,
          kilosNetos,
          mermaRealKg,
          precioVentaUsd,
          totalVentaNetoUsd,
          tasaCambio: tasaFija,
          totalVentaNetoBs: Number((totalVentaNetoUsd * tasaFija).toFixed(2)),
          abonos: nuevosAbonos,
          restaUsd,
          devolucionKg: mermaRealKg,
          devolucionNota,
          fotoBase64: OperacionMediaDraft.fotoVentaBase64 || anterior.fotoBase64 || ""
        };
        AppState.ventas[idx] = ventaActualizada;

        OperacionMediaDraft.fotoVentaBase64 = "";
        e.target.reset();
        setModoEdicionVenta(null);
        document.getElementById("vta-abono-fecha").value = hoyISO();
        refrescarTimeEstatico();
        saveState();
        renderTodo();
        calcularVistaVenta();

        await apiCall({
          action: "actualizarVenta",
          idempotency_key: `${idempotencyKey}_edit_${Date.now()}`,
          datos: {
            fecha_hora: ahoraISO(),
            id_orden_despacho: ventaActualizada.id,
            idempotency_key: idempotencyKey,
            id_comprador: cli.id,
            nombre_comprador: cli.nombreApellidos,
            variedad: producto,
            kilos: kilosNetos,
            kilos_brutos: kilos,
            merma_real_kg: mermaRealKg,
            precio_unitario: precioVentaUsd,
            moneda: "USD",
            tasa_cambio: tasaFija,
            monto_cobrado_usd: totalAbonado,
            foto_factura: ventaActualizada.fotoBase64,
            lat: ventaActualizada.lat ?? AppState.coords?.lat,
            lng: ventaActualizada.lng ?? AppState.coords?.lng,
            notas: JSON.stringify({
              idProducto,
              idempotencyKey,
              unidad,
              kilosBrutos: kilos,
              kilosNetos,
              mermaRealKg,
              devolucionKg: mermaRealKg,
              devolucionNota,
              tasaCambio: tasaFija,
              abonos: nuevosAbonos,
              restaUsd,
              time: ventaActualizada.time
            })
          }
        });
      }
      return;
    }

    const ventaId = uid("vta");
    if (AppState.ventas.some((v) => v.id === ventaId || v.idempotencyKey === ventaId)) return;

    const montoAbonoFijo = Number(abonoIngresado.toFixed(2));
    const abonoInicialId = uid("abn");
    const abonos =
      montoAbonoFijo > 0
        ? [{
            id: abonoInicialId,
            idempotencyKey: abonoInicialId,
            fecha: abonoFecha,
            monto: montoAbonoFijo,
            tasaCambio: tasaCongelada,
            montoBs: Number((montoAbonoFijo * tasaCongelada).toFixed(2))
          }]
        : [];
    const totalAbonado = Number(
      abonos.reduce((a, b) => a + Number(b.monto || 0), 0).toFixed(2)
    );
    const restaUsd = Number(Math.max(0, totalVentaNetoUsd - totalAbonado).toFixed(2));
    const timeStr = ahoraTimeStr();

    const venta = {
      id: ventaId,
      idempotencyKey: ventaId,
      time: timeStr,
      fecha: hoyISO(),
      clienteId: cli.id,
      clienteNombre: cli.nombreApellidos,
      producto,
      idProducto,
      unidad,
      kilos,
      kilosNetos,
      mermaRealKg,
      precioVentaUsd,
      totalVentaNetoUsd,
      tasaCambio: tasaCongelada,
      totalVentaNetoBs: Number((totalVentaNetoUsd * tasaCongelada).toFixed(2)),
      abonos,
      restaUsd,
      devolucionKg: mermaRealKg,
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
      idempotency_key: venta.idempotencyKey,
      datos: {
        fecha_hora: ahoraISO(),
        id_orden_despacho: venta.id,
        idempotency_key: venta.idempotencyKey,
        id_comprador: cli.id,
        nombre_comprador: cli.nombreApellidos,
        variedad: producto,
        kilos: kilosNetos,
        kilos_brutos: kilos,
        merma_real_kg: mermaRealKg,
        precio_unitario: precioVentaUsd,
        moneda: "USD",
        tasa_cambio: tasaCongelada,
        monto_cobrado_usd: totalAbonado,
        foto_factura: venta.fotoBase64,
        lat: AppState.coords?.lat,
        lng: AppState.coords?.lng,
        notas: JSON.stringify({
          idProducto,
          idempotencyKey: venta.idempotencyKey,
          unidad,
          kilosBrutos: kilos,
          kilosNetos,
          mermaRealKg,
          devolucionKg: mermaRealKg,
          devolucionNota,
          tasaCambio: tasaCongelada,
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
    if (!venta || !Number.isFinite(monto) || monto <= 0) return;

    const saldoPendiente = Number(Number(venta.restaUsd ?? venta.totalVentaNetoUsd ?? 0).toFixed(2));
    if (saldoPendiente <= 0) {
      alert("Esta venta ya no tiene saldo pendiente.");
      return;
    }
    if (monto > saldoPendiente) {
      alert(`El abono (${fmtUSD(monto)}) supera la resta pendiente (${fmtUSD(saldoPendiente)}).`);
      return;
    }

    const idAbono = uid("abn");
    const tasaCongelada = obtenerTasaCongelada();
    const resAbono = agregarAbonoAVentaSinDuplicar(venta, monto, fecha, idAbono, tasaCongelada);
    if (!resAbono.ok) return;

    document.getElementById("modal-abono-venta")?.classList.add("hidden");
    saveState();
    renderTodo();

    await apiCall({
      action: "registrarAbono",
      idempotency_key: idAbono,
      datos: {
        fecha_hora: fecha,
        tipo_movimiento: "cobro_venta",
        id_operacion: venta.id,
        id_contraparte: venta.clienteId,
        moneda: "USD",
        monto_moneda: Number(monto.toFixed(2)),
        tasa_cambio: resAbono.tasaCambio,
        id_abono: idAbono,
        idempotency_key: idAbono
      }
    });
  });
}

function abrirModalAbonoVenta(venta) {
  const saldoPendiente = Number(Number(venta?.restaUsd ?? venta?.totalVentaNetoUsd ?? 0).toFixed(2));
  const montoInput = document.getElementById("abn-monto");
  document.getElementById("abn-venta-id").value = venta.id;
  if (montoInput) {
    montoInput.value = "";
    montoInput.max = String(saldoPendiente);
  }
  document.getElementById("abn-fecha").value = hoyISO();
  document.getElementById("modal-abono-contexto").textContent =
    `Cliente: ${venta.clienteNombre} · Total: ${fmtUSD(venta.totalVentaNetoUsd)} · Resta actual: ${fmtUSD(saldoPendiente)}`;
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

    const mermaKg = Math.max(0, Number(v.mermaRealKg ?? v.devolucionKg ?? 0));
    const devTxt = [
      mermaKg > 0 ? `Merma real: ${fmtMoney(mermaKg)} kg` : "",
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
      if (!confirm("¿Eliminar esta venta?")) return;

      const idxRespaldo = AppState.ventas.findIndex((x) => x.id === v.id);
      const respaldo = idxRespaldo !== -1 ? AppState.ventas[idxRespaldo] : null;
      const eraEdicionActiva = ventaEditandoId === v.id;

      if (eraEdicionActiva) {
        OperacionMediaDraft.fotoVentaBase64 = "";
        document.getElementById("form-venta")?.reset();
        setModoEdicionVenta(null);
        document.getElementById("vta-abono-fecha").value = hoyISO();
        refrescarTimeEstatico();
        calcularVistaVenta();
      }

      AppState.ventas = AppState.ventas.filter((x) => x.id !== v.id);
      saveState();
      renderTodo();

      try {
        await apiCall({ action: "eliminarVenta", id: v.id });
      } catch (err) {
        if (respaldo) {
          AppState.ventas.splice(Math.min(idxRespaldo, AppState.ventas.length), 0, respaldo);
          saveState();
          renderTodo();
        }
        alert("No se pudo sincronizar la eliminación de la venta. Se restauró el registro.");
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

    const tasaCongelada = obtenerTasaCongelada();

    if (gastoEditandoId) {
      const idx = AppState.gastos.findIndex((g) => g.id === gastoEditandoId);
      if (idx !== -1) {
        const anterior = AppState.gastos[idx];
        const tasaFija = anterior.tasaCambio ?? tasaCongelada;
        const idempotencyKey = anterior.idempotencyKey || anterior.id;
        AppState.gastos[idx] = {
          ...anterior,
          idempotencyKey,
          concepto,
          monto,
          fecha,
          tasaCambio: tasaFija,
          montoBs: Number((monto * tasaFija).toFixed(2))
        };
      }
      e.target.reset();
      setModoEdicionGasto(null);
      document.getElementById("gasto-fecha").value = hoyISO();
      saveState();
      renderTodo();
      return;
    }

    const gastoId = uid("gst");
    if (AppState.gastos.some((g) => g.id === gastoId || g.idempotencyKey === gastoId)) return;

    const item = {
      id: gastoId,
      idempotencyKey: gastoId,
      concepto,
      monto,
      fecha,
      tasaCambio: tasaCongelada,
      montoBs: Number((monto * tasaCongelada).toFixed(2))
    };
    AppState.gastos.unshift(item);
    e.target.reset();
    document.getElementById("gasto-fecha").value = hoyISO();
    saveState();
    renderTodo();

    await apiCall({
      action: "registrarGasto",
      idempotency_key: item.idempotencyKey,
      datos: {
        id_gasto: item.id,
        idempotency_key: item.idempotencyKey,
        fecha_hora: fecha,
        categoria: "operativo",
        descripcion: concepto,
        moneda: "USD",
        monto_moneda: monto,
        tasa_cambio: tasaCongelada,
        monto_bs: item.montoBs
      }
    });
  });
}

function renderGastos() {
  const tbody = document.getElementById("gastos-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.gastos || []).forEach((g) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${g.fecha || "—"}</td>
      <td><strong>${g.concepto}</strong></td>
      <td><strong>${fmtUSD(g.monto)}</strong></td>
      <td style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn-secondary btn-edit-gst">Editar</button>
        <button type="button" class="btn-danger-outline btn-del-gst">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-edit-gst")?.addEventListener("click", () => setModoEdicionGasto(g));
    tr.querySelector(".btn-del-gst")?.addEventListener("click", () => {
      if (!confirm("¿Eliminar este gasto?")) return;
      AppState.gastos = AppState.gastos.filter((x) => x.id !== g.id);
      if (gastoEditandoId === g.id) {
        document.getElementById("form-gasto")?.reset();
        setModoEdicionGasto(null);
      }
      saveState();
      renderTodo();
    });
    tbody.appendChild(tr);
  });
}

function renderDepositoYBalance() {
  const totalInvertido = (AppState.compras || []).reduce((acc, c) => acc + Number(c.totalUsd || 0), 0);
  const totalVentasNetas = (AppState.ventas || []).reduce((acc, v) => acc + Number(v.totalVentaNetoUsd || 0), 0);
  const totalGastos = (AppState.gastos || []).reduce((acc, g) => acc + Number(g.monto || 0), 0);
  const totalReclamos = (AppState.reclamos || []).reduce((acc, r) => acc + Number(r.monto || 0), 0);
  const gastosYReclamos = totalGastos + totalReclamos;
  const balanceNeto = totalVentasNetas - totalInvertido - gastosYReclamos;

  const totalMermaKg = (AppState.ventas || []).reduce(
    (acc, v) => acc + Math.max(0, Number(v.mermaRealKg ?? v.devolucionKg ?? 0)),
    0
  );
  const totalMermaUsd = (AppState.ventas || []).reduce((acc, v) => {
    const mKg = Math.max(0, Number(v.mermaRealKg ?? v.devolucionKg ?? 0));
    return acc + mKg * Number(v.precioVentaUsd || 0);
  }, 0);

  const setTxt = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };

  setTxt("dep-total-invertido", fmtUSD(totalInvertido));
  setTxt("dep-total-costo", fmtUSD(totalInvertido));
  setTxt("dep-merma-usd", fmtUSD(totalMermaUsd));
  setTxt("dep-merma-kg", `${fmtMoney(totalMermaKg)} kg (Merma real / devoluciones)`);
  setTxt("dep-ganancia-usd", fmtUSD(totalVentasNetas - totalInvertido));

  setTxt("kpi-ventas", fmtMoney(totalVentasNetas));
  setTxt("kpi-compras", fmtMoney(totalInvertido));
  setTxt("kpi-gastos", fmtMoney(gastosYReclamos));
  setTxt("kpi-balance", fmtMoney(balanceNeto));

  const tbody = document.getElementById("deposito-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  const rubros = new Set([
    ...getNombresRubrosMercancia(),
    ...(AppState.compras || []).map((c) => c.producto).filter(Boolean),
    ...(AppState.ventas || []).map((v) => v.producto).filter(Boolean)
  ]);

  rubros.forEach((prod) => {
    const existenciaKg = calcularExistenciaRealProducto(prod);
    const mermaProdKg = calcularMermaRealProducto(prod);
    const invProd = (AppState.compras || [])
      .filter((c) => String(c.producto || "").trim().toLowerCase() === prod.toLowerCase())
      .reduce((acc, c) => acc + Number(c.totalUsd || 0), 0);
    const vtaProd = (AppState.ventas || [])
      .filter((v) => String(v.producto || "").trim().toLowerCase() === prod.toLowerCase())
      .reduce((acc, v) => acc + Number(v.totalVentaNetoUsd || 0), 0);
    const mermaProdUsd = (AppState.ventas || [])
      .filter((v) => String(v.producto || "").trim().toLowerCase() === prod.toLowerCase())
      .reduce((acc, v) => acc + Math.max(0, Number(v.mermaRealKg ?? v.devolucionKg ?? 0)) * Number(v.precioVentaUsd || 0), 0);

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${prod}</strong></td>
      <td><strong>${fmtMoney(existenciaKg)} kg</strong></td>
      <td>${fmtUSD(invProd)}</td>
      <td>${fmtUSD(invProd)}</td>
      <td>${fmtMoney(mermaProdKg)} kg · ${fmtUSD(mermaProdUsd)}</td>
      <td><strong>${fmtUSD(vtaProd - invProd)}</strong></td>
    `;
    tbody.appendChild(tr);
  });
}

function renderTodo() {
  renderSelectProveedoresCompra();
  renderSelectClientesVenta();
  renderCompras();
  renderVentas();
  renderGastos();
  renderDepositoYBalance();

  if (typeof window.renderMercancia === "function") window.renderMercancia();
  if (typeof window.renderProveedores === "function") window.renderProveedores();
  if (typeof window.renderClientes === "function") window.renderClientes();
  if (typeof window.renderReclamos === "function") window.renderReclamos();
  if (typeof window.renderVehiculos === "function") window.renderVehiculos();
  if (typeof window.renderChat === "function") window.renderChat();
  if (typeof window.actualizarMapaYSubvistas === "function") window.actualizarMapaYSubvistas();
}

document.addEventListener("DOMContentLoaded", () => {
  loadState();
  initLoginYNAvegacion();
  initCompraEvents();
  initVentaEvents();
  initBalanceGastosEvents();

  const abonoFechaInput = document.getElementById("vta-abono-fecha");
  const gastoFechaInput = document.getElementById("gasto-fecha");
  if (abonoFechaInput && !abonoFechaInput.value) abonoFechaInput.value = hoyISO();
  if (gastoFechaInput && !gastoFechaInput.value) gastoFechaInput.value = hoyISO();

  refrescarTimeEstatico();
  calcularVistaCompra();
  calcularVistaVenta();
});
