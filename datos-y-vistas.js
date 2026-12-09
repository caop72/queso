window.CONFIG = window.CONFIG || {
  API_URL: "",
  MEDIDOR_ID: "USR-0002",
  MEDIDOR_PIN: "1234"
};

const STORAGE_KEY_STATE = "la_quesera_state_v1";
const STORAGE_KEY_BACKUP = "la_quesera_state_backup_v1";
const STORAGE_KEY_QUEUE = "la_quesera_pendiente_sync_v1";

window.AppState = window.AppState || {
  pinAcceso: "1234",
  tasaCambio: 48.5,
  coords: { lat: 9.9115, lng: -67.3536 },
  mediadorCoords: null,
  catalogoMercancia: [
    {
      nombre: "Queso Duro Llanero",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Queso Arepero",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Queso Mozarela",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Queso Blanco Semiduro",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Queso de Mano",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Queso Guayanés",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Queso Telita",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Cuajada Fresca",
      unidadesCompra: ["Paño", "Piezas"],
      unidadesVenta: ["Paño", "Piezas", "kg detallados"],
      permiteDetallado: true
    },
    {
      nombre: "Nata Artesanal",
      unidadesCompra: ["Caja", "Piezas"],
      unidadesVenta: ["kg detallados", "Piezas"],
      permiteDetallado: true
    },
    {
      nombre: "Huevos Criollos",
      unidadesCompra: ["Caja"],
      unidadesVenta: ["Cartón", "Unidades"],
      permiteDetallado: false
    }
  ],
  unidadesCompraCatalogo: ["Paño", "Piezas", "Caja"],
  unidadesVentaCatalogo: ["Paño", "Piezas", "kg detallados", "Cartón", "Unidades"],
  proveedores: [],
  clientes: [],
  compras: [],
  ventas: [],
  gastos: [],
  mermas: [],
  reclamos: [],
  vehiculos: [],
  mensajes: []
};

let _fotoCompraDataUrl = "";
let _actividadEnfocadaId = "";
let _destinoRutaActivo = null;
let _rubroEditandoNombre = "";
let _unidadesCompraTemporales = [];
let _unidadesVentaTemporales = [];
let _mapaLeaflet = null;
let _capaMarcadores = null;
let _lineaRuta = null;

function uid(pref = "id") {
  return `${pref}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function hoyISO() {
  return new Date().toISOString().slice(0, 10);
}

function ahoraTexto() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hora = d.toLocaleTimeString("es-VE", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
  return `${dd}/${mm}/${yyyy}, ${hora}`;
}

function ahoraAeropuerto() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = String(d.getFullYear()).padStart(4, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}:${mm}:${yyyy}: ${hh}:${min}`;
}

function tickRelojEnVivo() {
  const txtAero = ahoraAeropuerto();
  const inp = document.getElementById("cmp-time");
  const inpVta = document.getElementById("vta-time");
  if (inp) inp.value = txtAero;
  if (inpVta) inpVta.value = txtAero;
}

function fmtNum(n, dec = 2) {
  const num = Number(n) || 0;
  return num.toLocaleString("es-VE", {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec
  });
}

function fmtUSD(n) {
  const num = Number(n) || 0;
  return `$${fmtNum(num, 2)}`;
}

function esUnidadProhibida(nombreUnidad) {
  return String(nombreUnidad || "").trim().toLowerCase() === "unidad";
}

function normalizarListaUnidades(arr) {
  const salida = [];
  (Array.isArray(arr) ? arr : []).forEach((u) => {
    const limpio = String(u || "").trim();
    if (!limpio || esUnidadProhibida(limpio)) return;
    if (!salida.some((x) => x.toLowerCase() === limpio.toLowerCase())) {
      salida.push(limpio);
    }
  });
  return salida;
}

function getNombresRubrosMercancia() {
  return (window.AppState.catalogoMercancia || [])
    .map((r) => String(r.nombre || "").trim())
    .filter(Boolean);
}

function leerColaPendiente() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_QUEUE);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

function guardarColaPendiente(cola) {
  try {
    localStorage.setItem(STORAGE_KEY_QUEUE, JSON.stringify(cola));
  } catch (_) {}
  actualizarBadgesRed();
}

function encolarOperacionOffline(operacion) {
  const cola = leerColaPendiente();
  cola.push({
    ...operacion,
    encoladoEn: new Date().toISOString()
  });
  guardarColaPendiente(cola);
}

function actualizarBadgesRed() {
  const online = navigator.onLine;
  const badgeRed = document.getElementById("estado-conexion-badge");
  const badgeCola = document.getElementById("estado-cola-badge");
  const cola = leerColaPendiente();

  if (badgeRed) {
    badgeRed.textContent = online ? "En línea" : "Sin señal (Offline)";
    badgeRed.className = `semaforo ${online ? "semaforo-verde" : "semaforo-amarillo"}`;
  }
  if (badgeCola) {
    badgeCola.textContent = `Pendientes: ${cola.length}`;
  }
}

function guardarRespaldoSeguro() {
  try {
    const tieneDatos =
      (AppState.compras && AppState.compras.length > 0) ||
      (AppState.ventas && AppState.ventas.length > 0) ||
      (AppState.proveedores && AppState.proveedores.length > 0) ||
      (AppState.clientes && AppState.clientes.length > 0) ||
      (AppState.gastos && AppState.gastos.length > 0) ||
      (AppState.catalogoMercancia && AppState.catalogoMercancia.length > 0);
    if (tieneDatos) {
      localStorage.setItem(STORAGE_KEY_BACKUP, JSON.stringify(window.AppState));
    }
  } catch (_) {}
}

function rescatarRespaldoSiEstaVacio() {
  const vacio =
    (!AppState.compras || AppState.compras.length === 0) &&
    (!AppState.ventas || AppState.ventas.length === 0) &&
    (!AppState.proveedores || AppState.proveedores.length === 0) &&
    (!AppState.clientes || AppState.clientes.length === 0);

  if (!vacio) return;

  try {
    const rawBackup = localStorage.getItem(STORAGE_KEY_BACKUP);
    if (!rawBackup) return;
    const bak = JSON.parse(rawBackup);
    if (bak && typeof bak === "object") {
      [
        "compras",
        "ventas",
        "proveedores",
        "clientes",
        "gastos",
        "reclamos",
        "vehiculos",
        "mensajes",
        "mermas",
        "catalogoMercancia"
      ].forEach((k) => {
        if (Array.isArray(bak[k]) && bak[k].length > 0) {
          AppState[k] = bak[k];
        }
      });
      saveState();
    }
  } catch (_) {}
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(window.AppState));
    guardarRespaldoSeguro();
  } catch (_) {}
}

function cargarStateLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STATE);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      window.AppState = { ...window.AppState, ...parsed };
    }
  } catch (_) {}
}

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
        nombre: "Queso Duro Llanero",
        unidadesCompra: ["Paño", "Piezas"],
        unidadesVenta: ["Paño", "Piezas", "kg detallados"],
        permiteDetallado: true
      },
      {
        nombre: "Queso Arepero",
        unidadesCompra: ["Paño", "Piezas"],
        unidadesVenta: ["Paño", "Piezas", "kg detallados"],
        permiteDetallado: true
      }
    ];
  }

  s.unidadesCompraCatalogo = normalizarListaUnidades(
    s.unidadesCompraCatalogo && s.unidadesCompraCatalogo.length
      ? s.unidadesCompraCatalogo
      : ["Paño", "Piezas", "Caja"]
  );

  s.unidadesVentaCatalogo = normalizarListaUnidades(
    s.unidadesVentaCatalogo && s.unidadesVentaCatalogo.length
      ? s.unidadesVentaCatalogo
      : ["Paño", "Piezas", "kg detallados", "Cartón", "Unidades"]
  );

  s.proveedores = Array.isArray(s.proveedores) ? s.proveedores : [];
  s.clientes = Array.isArray(s.clientes) ? s.clientes : [];
  s.compras = Array.isArray(s.compras) ? s.compras : [];
  s.ventas = Array.isArray(s.ventas) ? s.ventas : [];
  s.gastos = Array.isArray(s.gastos) ? s.gastos : [];
  s.mermas = Array.isArray(s.mermas) ? s.mermas : [];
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
    : normalizarListaUnidades(unidadesCompraArr).length > 0
      ? normalizarListaUnidades(unidadesCompraArr)
      : ["Paño"];

  const uVentaCombinada = normalizarListaUnidades([
    ...(Array.isArray(unidadesVentaArr) ? unidadesVentaArr : []),
    ...(esQuesoDuro ? [] : uCompra)
  ]);

  const uVenta =
    uVentaCombinada.length > 0 ? uVentaCombinada : ["Paño", "kg detallados"];

  AppState.unidadesCompraCatalogo = normalizarListaUnidades([
    ...(AppState.unidadesCompraCatalogo || []),
    ...uCompra
  ]);

  AppState.unidadesVentaCatalogo = normalizarListaUnidades([
    ...(AppState.unidadesVentaCatalogo || []),
    ...uVenta
  ]);

  const idx = (AppState.catalogoMercancia || []).findIndex(
    (r) => String(r.nombre || "").trim().toLowerCase() === limpio.toLowerCase()
  );

  const detCalculado =
    typeof permiteDetallado === "boolean"
      ? permiteDetallado
      : uVenta.some((u) => u.toLowerCase().includes("kg"));

  const nuevoItem = {
    nombre: limpio,
    unidadesCompra: uCompra,
    unidadesVenta: uVenta,
    permiteDetallado: detCalculado
  };

  if (idx !== -1) {
    AppState.catalogoMercancia[idx] = nuevoItem;
  } else {
    AppState.catalogoMercancia.push(nuevoItem);
  }

  saveState();
  renderTodo();
}

function renombrarUnidadEnCatalogo(tipo, nombreAnterior) {
  const esCompra = tipo === "compra";
  const anterior = String(nombreAnterior || "").trim();
  if (!anterior) return;

  const nuevoNombre = prompt(
    `Editar nombre de la unidad de ${esCompra ? "compra" : "venta"}:`,
    anterior
  );
  if (nuevoNombre === null) return;
  const limpio = String(nuevoNombre || "").trim();
  if (!limpio || limpio.toLowerCase() === anterior.toLowerCase()) return;

  if (esUnidadProhibida(limpio)) {
    alert('No se permite el término "Unidad". Especifique el tipo concreto (ej. Saco, Guacal, Piezas, Caja).');
    return;
  }

  if (esCompra) {
    AppState.unidadesCompraCatalogo = normalizarListaUnidades(
      (AppState.unidadesCompraCatalogo || []).map((u) =>
        String(u).toLowerCase() === anterior.toLowerCase() ? limpio : u
      )
    );
    _unidadesCompraTemporales = normalizarListaUnidades(
      _unidadesCompraTemporales.map((u) =>
        String(u).toLowerCase() === anterior.toLowerCase() ? limpio : u
      )
    );
    (AppState.catalogoMercancia || []).forEach((r) => {
      if (Array.isArray(r.unidadesCompra)) {
        r.unidadesCompra = normalizarListaUnidades(
          r.unidadesCompra.map((u) =>
            String(u).toLowerCase() === anterior.toLowerCase() ? limpio : u
          )
        );
      }
    });
    (AppState.compras || []).forEach((c) => {
      if (String(c.unidad || "").toLowerCase() === anterior.toLowerCase()) {
        c.unidad = limpio;
      }
    });
  } else {
    AppState.unidadesVentaCatalogo = normalizarListaUnidades(
      (AppState.unidadesVentaCatalogo || []).map((u) =>
        String(u).toLowerCase() === anterior.toLowerCase() ? limpio : u
      )
    );
    _unidadesVentaTemporales = normalizarListaUnidades(
      _unidadesVentaTemporales.map((u) =>
        String(u).toLowerCase() === anterior.toLowerCase() ? limpio : u
      )
    );
    (AppState.catalogoMercancia || []).forEach((r) => {
      if (Array.isArray(r.unidadesVenta)) {
        r.unidadesVenta = normalizarListaUnidades(
          r.unidadesVenta.map((u) =>
            String(u).toLowerCase() === anterior.toLowerCase() ? limpio : u
          )
        );
      }
    });
    (AppState.ventas || []).forEach((v) => {
      if (String(v.unidad || "").toLowerCase() === anterior.toLowerCase()) {
        v.unidad = limpio;
      }
    });
  }

  saveState();
  renderTodo();
  const esQuesoDuro =
    String(document.getElementById("rubro-nombre")?.value || "").trim().toLowerCase() === "queso duro";
  pintarChecksModalRubro(esQuesoDuro);
}

function borrarUnidadDelCatalogo(tipo, nombreUnidad) {
  const esCompra = tipo === "compra";
  const limpio = String(nombreUnidad || "").trim();
  if (!limpio) return;

  if (!confirm(`¿Borrar la unidad "${limpio}" del catálogo de ${esCompra ? "compra" : "venta"}?`)) {
    return;
  }

  if (esCompra) {
    AppState.unidadesCompraCatalogo = (AppState.unidadesCompraCatalogo || []).filter(
      (u) => String(u).toLowerCase() !== limpio.toLowerCase()
    );
    _unidadesCompraTemporales = _unidadesCompraTemporales.filter(
      (u) => String(u).toLowerCase() !== limpio.toLowerCase()
    );
    (AppState.catalogoMercancia || []).forEach((r) => {
      if (Array.isArray(r.unidadesCompra)) {
        r.unidadesCompra = r.unidadesCompra.filter(
          (u) => String(u).toLowerCase() !== limpio.toLowerCase()
        );
      }
    });
  } else {
    AppState.unidadesVentaCatalogo = (AppState.unidadesVentaCatalogo || []).filter(
      (u) => String(u).toLowerCase() !== limpio.toLowerCase()
    );
    _unidadesVentaTemporales = _unidadesVentaTemporales.filter(
      (u) => String(u).toLowerCase() !== limpio.toLowerCase()
    );
    (AppState.catalogoMercancia || []).forEach((r) => {
      if (Array.isArray(r.unidadesVenta)) {
        r.unidadesVenta = r.unidadesVenta.filter(
          (u) => String(u).toLowerCase() !== limpio.toLowerCase()
        );
      }
    });
  }

  saveState();
  renderTodo();
  const esQuesoDuro =
    String(document.getElementById("rubro-nombre")?.value || "").trim().toLowerCase() === "queso duro";
  pintarChecksModalRubro(esQuesoDuro);
}

function pintarChecksModalRubro(esQuesoDuro = false) {
  const contCompra = document.getElementById("rubro-checks-compra");
  const contVenta = document.getElementById("rubro-checks-venta");
  if (!contCompra || !contVenta) return;

  const catalogoCompra = normalizarListaUnidades(
    AppState.unidadesCompraCatalogo || ["Paño", "Piezas", "Caja"]
  );
  const catalogoVenta = normalizarListaUnidades(
    AppState.unidadesVentaCatalogo || ["Paño", "Piezas", "kg detallados", "Cartón", "Unidades"]
  );

  const compraValida = normalizarListaUnidades(_unidadesCompraTemporales);
  const ventaValida = normalizarListaUnidades(_unidadesVentaTemporales);

  const compraParaVenta = esQuesoDuro
    ? compraValida.filter((u) => u.toLowerCase() !== "paño")
    : compraValida;

  const opcionesCompra = esQuesoDuro
    ? ["Paño"]
    : normalizarListaUnidades([...catalogoCompra, ...compraValida]);

  const opcionesVenta = normalizarListaUnidades([
    ...catalogoVenta,
    ...compraParaVenta,
    ...ventaValida
  ]);

  contCompra.innerHTML = "";
  opcionesCompra.forEach((u) => {
    const lbl = document.createElement("label");
    lbl.className = "check-pill";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = u;
    cb.checked = esQuesoDuro
      ? u.toLowerCase() === "paño"
      : compraValida.some((x) => x.toLowerCase() === u.toLowerCase());
    cb.disabled = esQuesoDuro;

    cb.addEventListener("change", () => {
      if (cb.checked) {
        _unidadesCompraTemporales = normalizarListaUnidades([..._unidadesCompraTemporales, u]);
        AppState.unidadesVentaCatalogo = normalizarListaUnidades([
          ...(AppState.unidadesVentaCatalogo || []),
          u
        ]);
        _unidadesVentaTemporales = normalizarListaUnidades([..._unidadesVentaTemporales, u]);
      } else {
        _unidadesCompraTemporales = _unidadesCompraTemporales.filter(
          (x) => x.toLowerCase() !== u.toLowerCase()
        );
      }
      pintarChecksModalRubro(esQuesoDuro);
    });

    const sp = document.createElement("span");
    sp.textContent = u;
    lbl.append(cb, sp);

    if (!esQuesoDuro) {
      const btnEdit = document.createElement("button");
      btnEdit.type = "button";
      btnEdit.className = "check-pill-accion";
      btnEdit.title = `Editar unidad "${u}"`;
      btnEdit.textContent = "✎";
      btnEdit.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        renombrarUnidadEnCatalogo("compra", u);
      });

      const btnDel = document.createElement("button");
      btnDel.type = "button";
      btnDel.className = "check-pill-accion check-pill-borrar";
      btnDel.title = `Borrar unidad "${u}"`;
      btnDel.textContent = "×";
      btnDel.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        borrarUnidadDelCatalogo("compra", u);
      });

      lbl.append(btnEdit, btnDel);
    }

    contCompra.appendChild(lbl);
  });

  contVenta.innerHTML = "";
  opcionesVenta.forEach((u) => {
    const lbl = document.createElement("label");
    lbl.className = "check-pill";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = u;
    cb.checked =
      ventaValida.some((x) => x.toLowerCase() === u.toLowerCase()) ||
      (!esQuesoDuro && compraValida.some((x) => x.toLowerCase() === u.toLowerCase()));

    cb.addEventListener("change", () => {
      if (cb.checked) {
        _unidadesVentaTemporales = normalizarListaUnidades([..._unidadesVentaTemporales, u]);
      } else {
        _unidadesVentaTemporales = _unidadesVentaTemporales.filter(
          (x) => x.toLowerCase() !== u.toLowerCase()
        );
      }
    });

    const sp = document.createElement("span");
    sp.textContent = u;
    lbl.append(cb, sp);

    const btnEdit = document.createElement("button");
    btnEdit.type = "button";
    btnEdit.className = "check-pill-accion";
    btnEdit.title = `Editar unidad "${u}"`;
    btnEdit.textContent = "✎";
    btnEdit.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      renombrarUnidadEnCatalogo("venta", u);
    });

    const btnDel = document.createElement("button");
    btnDel.type = "button";
    btnDel.className = "check-pill-accion check-pill-borrar";
    btnDel.title = `Borrar unidad "${u}"`;
    btnDel.textContent = "×";
    btnDel.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      borrarUnidadDelCatalogo("venta", u);
    });

    lbl.append(btnEdit, btnDel);
    contVenta.appendChild(lbl);
  });
}

function agregarUnidadEscritaEnModal(tipo) {
  const esCompra = tipo === "compra";
  const inputId = esCompra ? "rubro-nueva-unidad-compra" : "rubro-nueva-unidad-venta";
  const inp = document.getElementById(inputId);
  if (!inp) return;

  const candidatos = String(inp.value || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

  if (!candidatos.length) return;

  if (candidatos.some((u) => esUnidadProhibida(u))) {
    alert('No se permite el término "Unidad". Especifique el tipo concreto (ej. Saco, Guacal, Piezas, Caja).');
    return;
  }

  const nuevas = normalizarListaUnidades(candidatos);
  const esQuesoDuro =
    String(document.getElementById("rubro-nombre")?.value || "").trim().toLowerCase() === "queso duro";

  if (esCompra) {
    AppState.unidadesCompraCatalogo = normalizarListaUnidades([
      ...(AppState.unidadesCompraCatalogo || []),
      ...nuevas
    ]);
    if (!esQuesoDuro) {
      _unidadesCompraTemporales = normalizarListaUnidades([..._unidadesCompraTemporales, ...nuevas]);
    }
    AppState.unidadesVentaCatalogo = normalizarListaUnidades([
      ...(AppState.unidadesVentaCatalogo || []),
      ...nuevas
    ]);
    _unidadesVentaTemporales = normalizarListaUnidades([..._unidadesVentaTemporales, ...nuevas]);
  } else {
    AppState.unidadesVentaCatalogo = normalizarListaUnidades([
      ...(AppState.unidadesVentaCatalogo || []),
      ...nuevas
    ]);
    _unidadesVentaTemporales = normalizarListaUnidades([..._unidadesVentaTemporales, ...nuevas]);
  }

  inp.value = "";
  pintarChecksModalRubro(esQuesoDuro);
  inp.focus();
}

window.abrirModalNuevoRubro = function abrirModalNuevoRubro() {
  _rubroEditandoNombre = "";
  _unidadesCompraTemporales = ["Paño", "Piezas"];
  _unidadesVentaTemporales = ["Paño", "Piezas", "kg detallados"];

  const modal = document.getElementById("modal-rubro");
  const titulo = document.getElementById("modal-rubro-titulo");
  const inpNombre = document.getElementById("rubro-nombre");
  const inpUniCmp = document.getElementById("rubro-nueva-unidad-compra");
  const inpUniVta = document.getElementById("rubro-nueva-unidad-venta");

  if (titulo) titulo.textContent = "Nuevo Rubro";
  if (inpNombre) inpNombre.value = "";
  if (inpUniCmp) inpUniCmp.value = "";
  if (inpUniVta) inpUniVta.value = "";

  pintarChecksModalRubro(false);
  modal?.classList.add("open");
  inpNombre?.focus();
};

window.editarRubroCatalogo = function editarRubroCatalogo(nombreActual) {
  const item = (AppState.catalogoMercancia || []).find(
    (r) => String(r.nombre || "").trim().toLowerCase() === String(nombreActual || "").trim().toLowerCase()
  );
  if (!item) return;

  _rubroEditandoNombre = item.nombre;
  const esQuesoDuro = String(item.nombre || "").trim().toLowerCase() === "queso duro";
  _unidadesCompraTemporales = esQuesoDuro
    ? ["Paño"]
    : normalizarListaUnidades(item.unidadesCompra || ["Paño"]);
  _unidadesVentaTemporales = normalizarListaUnidades(item.unidadesVenta || ["Paño", "kg detallados"]);

  const modal = document.getElementById("modal-rubro");
  const titulo = document.getElementById("modal-rubro-titulo");
  const inpNombre = document.getElementById("rubro-nombre");
  const inpUniCmp = document.getElementById("rubro-nueva-unidad-compra");
  const inpUniVta = document.getElementById("rubro-nueva-unidad-venta");

  if (titulo) titulo.textContent = `Editar Rubro · ${item.nombre}`;
  if (inpNombre) inpNombre.value = item.nombre;
  if (inpUniCmp) inpUniCmp.value = "";
  if (inpUniVta) inpUniVta.value = "";

  pintarChecksModalRubro(esQuesoDuro);
  modal?.classList.add("open");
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

window.renderMercancia = function renderMercancia() {
  eliminarBotonesMasProhibidos();
  renderChecklistRubros("prov-productos-checklist");
  renderChecklistRubros("cli-productos-checklist");

  const tbody = document.getElementById("mercancia-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.catalogoMercancia || []).forEach((item) => {
    const esQuesoDuro = String(item.nombre || "").trim().toLowerCase() === "queso duro";
    const uCompra = esQuesoDuro
      ? ["Paño"]
      : normalizarListaUnidades(item.unidadesCompra || ["Paño"]);
    const uVenta = normalizarListaUnidades([
      ...(item.unidadesVenta || ["Paño", "kg detallados"]),
      ...(esQuesoDuro ? [] : uCompra)
    ]);
    const det =
      typeof item.permiteDetallado === "boolean"
        ? item.permiteDetallado
        : uVenta.some((u) => u.toLowerCase().includes("kg"));

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${item.nombre}</strong></td>
      <td>${uCompra.join(", ")}</td>
      <td>${uVenta.join(", ")}</td>
      <td>${det ? "Sí" : "No"}</td>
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
    tr.title = `Proveedor: ${p.nombreTienda} · Tel: ${p.telefono || "—"} · Rubros: ${prods}`;
    tr.innerHTML = `
      <td><strong>${p.nombreTienda}</strong></td>
      <td>${p.telefono || "—"}</td>
      <td>${prods}</td>
      <td style="white-space:nowrap;">
        <button type="button" class="btn-secondary-outline btn-det-prov">Detalles</button>
        <button type="button" class="btn-secondary-outline btn-ruta-prov">Ruta GPS</button>
        <button type="button" class="btn-danger-outline btn-del-prov">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-det-prov")?.addEventListener("click", () => {
      window.abrirDetalleActividad("proveedor", p.id);
    });
    tr.querySelector(".btn-ruta-prov")?.addEventListener("click", () => {
      window.trazarRutaDesdeMediador({
        titulo: `Proveedor: ${p.nombreTienda}`,
        lat: Number(p.lat),
        lng: Number(p.lng)
      });
    });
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
    tr.title = `Comprador: ${c.nombreApellidos} · CI/RIF: ${c.cedula || "—"} · Tel: ${c.telefono || "—"}`;
    tr.innerHTML = `
      <td><strong>${c.nombreApellidos}</strong></td>
      <td>${c.cedula || "—"}</td>
      <td>${c.telefono || "—"}</td>
      <td>${prods}</td>
      <td style="white-space:nowrap;">
        <button type="button" class="btn-secondary-outline btn-det-cli">Detalles</button>
        <button type="button" class="btn-secondary-outline btn-ruta-cli">Ruta GPS</button>
        <button type="button" class="btn-danger-outline btn-del-cli">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-det-cli")?.addEventListener("click", () => {
      window.abrirDetalleActividad("cliente", c.id);
    });
    tr.querySelector(".btn-ruta-cli")?.addEventListener("click", () => {
      window.trazarRutaDesdeMediador({
        titulo: `Comprador: ${c.nombreApellidos}`,
        lat: Number(c.lat),
        lng: Number(c.lng)
      });
    });
    tr.querySelector(".btn-del-cli")?.addEventListener("click", () => {
      if (!confirm(`¿Eliminar cliente "${c.nombreApellidos}"?`)) return;
      AppState.clientes = AppState.clientes.filter((x) => x.id !== c.id);
      saveState();
      renderTodo();
    });
    tbody.appendChild(tr);
  });
};

function calcularCompraEnVivo() {
  const cantidad = Number(document.getElementById("cmp-cantidad")?.value || 0);
  const kgPorUnidad = Number(document.getElementById("cmp-kg-unidad")?.value || 0);
  const precioUnidad = Number(document.getElementById("cmp-precio-unidad")?.value || 0);

  const cantOk = Number.isFinite(cantidad) && cantidad > 0 ? cantidad : 0;
  const kgUnitOk = Number.isFinite(kgPorUnidad) && kgPorUnidad > 0 ? kgPorUnidad : 0;
  const precioOk = Number.isFinite(precioUnidad) && precioUnidad > 0 ? precioUnidad : 0;

  const pesoTotalKg = kgUnitOk > 0 ? cantOk * kgUnitOk : cantOk;
  const totalCompraUsd = pesoTotalKg * precioOk;

  const pesoEl = document.getElementById("cmp-peso-display");
  const totalEl = document.getElementById("cmp-total-display");

  if (pesoEl) pesoEl.textContent = `${fmtNum(pesoTotalKg, 2)} kg`;
  if (totalEl) totalEl.textContent = fmtUSD(totalCompraUsd);

  return { cantidad: cantOk, kgPorUnidad: kgUnitOk, pesoTotalKg, precioUnidad: precioOk, totalCompraUsd };
}

function refrescarSelectsCompraVenta() {
  const selProv = document.getElementById("cmp-proveedor");
  const selProd = document.getElementById("cmp-producto");
  const selUni = document.getElementById("cmp-unidad");
  const selCliVta = document.getElementById("vta-cliente");
  const selProdVta = document.getElementById("vta-producto");
  const selUniVta = document.getElementById("vta-unidad");
  const selCliRec = document.getElementById("rec-cliente");

  const provs = AppState.proveedores || [];
  if (selProv) {
    const prev = selProv.value;
    selProv.innerHTML = provs.length
      ? provs.map((p) => `<option value="${p.id}">${p.nombreTienda}</option>`).join("")
      : `<option value="">Proveedor general</option>`;
    if (prev && Array.from(selProv.options).some((o) => o.value === prev)) selProv.value = prev;
  }

  if (selProd) {
    const prev = selProd.value;
    const rubros = getNombresRubrosMercancia();
    selProd.innerHTML = rubros.map((r) => `<option value="${r}">${r}</option>`).join("");
    if (prev && rubros.includes(prev)) {
      selProd.value = prev;
    } else if (rubros.includes("Queso Arepero")) {
      selProd.value = "Queso Arepero";
    }
  }

  if (selUni) {
    const prev = selUni.value;
    const prodActual = selProd?.value || "";
    const itemRubro = (AppState.catalogoMercancia || []).find(
      (r) => String(r.nombre || "").toLowerCase() === prodActual.toLowerCase()
    );
    const unidades =
      Array.isArray(itemRubro?.unidadesCompra) && itemRubro.unidadesCompra.length
        ? normalizarListaUnidades(itemRubro.unidadesCompra)
        : AppState.unidadesCompraCatalogo || ["Paño", "Piezas"];
    selUni.innerHTML = unidades.map((u) => `<option value="${u}">${u}</option>`).join("");
    if (prev && unidades.includes(prev)) {
      selUni.value = prev;
    } else if (unidades.includes("Piezas")) {
      selUni.value = "Piezas";
    }
  }

  const clientes = AppState.clientes || [];
  [selCliVta, selCliRec].forEach((sel) => {
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = clientes.length
      ? clientes.map((c) => `<option value="${c.id}">${c.nombreApellidos}</option>`).join("")
      : `<option value="">Cliente general</option>`;
    if (prev && Array.from(sel.options).some((o) => o.value === prev)) sel.value = prev;
  });

  if (selProdVta) {
    const prev = selProdVta.value;
    const disponibles = window.obtenerProductosDisponiblesParaCliente();
    selProdVta.innerHTML = disponibles.map((p) => `<option value="${p}">${p}</option>`).join("");
    if (prev && disponibles.includes(prev)) selProdVta.value = prev;
  }

  if (selUniVta) {
    const prev = selUniVta.value;
    const prodVtaActual = selProdVta?.value || "";
    const itemRubroVta = (AppState.catalogoMercancia || []).find(
      (r) => String(r.nombre || "").toLowerCase() === prodVtaActual.toLowerCase()
    );
    const unidadesVta = normalizarListaUnidades([
      ...(itemRubroVta?.unidadesVenta || AppState.unidadesVentaCatalogo || ["Paño", "Piezas", "kg detallados"]),
      ...(itemRubroVta?.unidadesCompra || [])
    ]);
    selUniVta.innerHTML = unidadesVta.map((u) => `<option value="${u}">${u}</option>`).join("");
    if (prev && unidadesVta.includes(prev)) {
      selUniVta.value = prev;
    } else if (unidadesVta.includes("kg detallados")) {
      selUniVta.value = "kg detallados";
    }
  }

  const provUno = document.getElementById("mapa-prov-uno");
  const provAlgunos = document.getElementById("mapa-prov-algunos");
  const cliUno = document.getElementById("mapa-cli-uno");
  const cliAlgunos = document.getElementById("mapa-cli-algunos");

  if (provUno) {
    const prev = provUno.value;
    provUno.innerHTML = provs.map((p) => `<option value="${p.id}">${p.nombreTienda}</option>`).join("");
    if (prev && Array.from(provUno.options).some((o) => o.value === prev)) provUno.value = prev;
  }
  if (provAlgunos) {
    const prevSel = Array.from(provAlgunos.selectedOptions || []).map((o) => o.value);
    provAlgunos.innerHTML = provs.map((p) => `<option value="${p.id}">${p.nombreTienda}</option>`).join("");
    Array.from(provAlgunos.options).forEach((o) => {
      o.selected = prevSel.includes(o.value);
    });
  }
  if (cliUno) {
    const prev = cliUno.value;
    cliUno.innerHTML = clientes.map((c) => `<option value="${c.id}">${c.nombreApellidos}</option>`).join("");
    if (prev && Array.from(cliUno.options).some((o) => o.value === prev)) cliUno.value = prev;
  }
  if (cliAlgunos) {
    const prevSel = Array.from(cliAlgunos.selectedOptions || []).map((o) => o.value);
    cliAlgunos.innerHTML = clientes.map((c) => `<option value="${c.id}">${c.nombreApellidos}</option>`).join("");
    Array.from(cliAlgunos.options).forEach((o) => {
      o.selected = prevSel.includes(o.value);
    });
  }
}

function capturarGeolocalizacionActual(timeoutMs = 6000) {
  return new Promise((resolve) => {
    const base = AppState.mediadorCoords || AppState.coords || { lat: 9.9115, lng: -67.3536 };
    const fallback = {
      lat: Number(base.lat) || 9.9115,
      lng: Number(base.lng) || -67.3536,
      zona: `${Number(base.lat || 9.9115).toFixed(4)}, ${Number(base.lng || -67.3536).toFixed(4)}`
    };

    if (!navigator.geolocation) {
      resolve(fallback);
      return;
    }

    let terminado = false;
    const timer = setTimeout(() => {
      if (!terminado) {
        terminado = true;
        resolve(fallback);
      }
    }, timeoutMs);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (terminado) return;
        terminado = true;
        clearTimeout(timer);
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        AppState.coords = { lat, lng };
        AppState.mediadorCoords = { lat, lng };
        saveState();
        resolve({
          lat,
          lng,
          zona: `${lat.toFixed(4)}, ${lng.toFixed(4)}`
        });
      },
      () => {
        if (terminado) return;
        terminado = true;
        clearTimeout(timer);
        resolve(fallback);
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 }
    );
  });
}

function calcularDistanciaKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

window.trazarRutaDesdeMediador = async function trazarRutaDesdeMediador(destino) {
  if (
    !destino ||
    typeof destino.lat !== "number" ||
    typeof destino.lng !== "number" ||
    Number.isNaN(destino.lat) ||
    Number.isNaN(destino.lng)
  ) {
    alert("Este registro no tiene coordenadas GPS válidas.");
    return;
  }

  const btnMapa = document.querySelector('.nav-btn[data-vista="vista-mapa"]');
  if (btnMapa && !document.getElementById("vista-mapa")?.classList.contains("active")) {
    btnMapa.click();
  }

  const med = await capturarGeolocalizacionActual();
  _destinoRutaActivo = {
    titulo: destino.titulo || "Destino",
    lat: Number(destino.lat),
    lng: Number(destino.lng)
  };

  const distKm = calcularDistanciaKm(med.lat, med.lng, _destinoRutaActivo.lat, _destinoRutaActivo.lng);
  const velocidadPromedioKmH = 38;
  const minutosEstimados = Math.max(1, Math.round((distKm / velocidadPromedioKmH) * 60));

  const coordsEl = document.getElementById("ruta-mediador-coords");
  const badgeEl = document.getElementById("ruta-estimacion-badge");
  const infoEl = document.getElementById("ruta-destino-info");

  if (coordsEl) coordsEl.textContent = `Ubicación mediador: ${med.lat.toFixed(5)}, ${med.lng.toFixed(5)}`;
  if (badgeEl) badgeEl.textContent = `Distancia: ${fmtNum(distKm, 2)} km · Tiempo: ~${minutosEstimados} min`;
  if (infoEl) {
    infoEl.textContent = `Destino: ${_destinoRutaActivo.titulo} (${_destinoRutaActivo.lat.toFixed(5)}, ${_destinoRutaActivo.lng.toFixed(5)}) — Estimado por carretera a ~${velocidadPromedioKmH} km/h.`;
  }

  actualizarMapaYSubvistas();
};

window.abrirDetalleActividad = function abrirDetalleActividad(tipo, id) {
  const modal = document.getElementById("modal-detalle-actividad");
  const tituloEl = document.getElementById("modal-detalle-titulo");
  const subEl = document.getElementById("modal-detalle-subtitulo");
  const cuerpoEl = document.getElementById("modal-detalle-cuerpo");
  const btnRuta = document.getElementById("btn-modal-trazar-ruta");
  if (!modal || !cuerpoEl) return;

  let html = "";
  let destinoRuta = null;

  if (tipo === "compra") {
    const c = (AppState.compras || []).find((x) => x.id === id);
    if (!c) return;
    if (tituloEl) tituloEl.textContent = `Compra · ${c.id}`;
    if (subEl) subEl.textContent = `${c.time || c.fecha || "—"}`;
    destinoRuta = { titulo: `Compra ${c.id} (${c.proveedorNombre})`, lat: Number(c.lat), lng: Number(c.lng) };
    html = `
      <p><strong>Proveedor:</strong> ${c.proveedorNombre || "Proveedor"}</p>
      <p><strong>Producto:</strong> ${c.producto || "—"} (${c.unidad || "Piezas"})</p>
      <p><strong>Cantidad / Peso:</strong> ${fmtNum(c.cantidad, 0)} und · <strong>${fmtNum(c.kgTotales, 2)} kg</strong></p>
      <p><strong>Precio / Total:</strong> ${fmtUSD(c.precioCompraUsd)} / <strong>${fmtUSD(c.totalUsd)}</strong></p>
      <p><strong>GeoUbicación:</strong> ${c.ubicacion || `${c.lat}, ${c.lng}`}</p>
      ${c.fotoDataUrl ? `<p><img src="${c.fotoDataUrl}" alt="Foto compra" style="max-width:100%;max-height:220px;border-radius:8px;border:1px solid #e5e7eb;" /></p>` : ""}
    `;
  } else if (tipo === "venta") {
    const v = (AppState.ventas || []).find((x) => x.id === id);
    if (!v) return;
    if (tituloEl) tituloEl.textContent = `Venta · ${v.id}`;
    if (subEl) subEl.textContent = `${v.time || v.fecha || "—"}`;
    destinoRuta = { titulo: `Venta ${v.id} (${v.clienteNombre})`, lat: Number(v.lat), lng: Number(v.lng) };
    html = `
      <p><strong>Comprador / Cliente:</strong> ${v.clienteNombre || "Cliente"}</p>
      <p><strong>Producto:</strong> ${v.producto || "—"} (${v.unidad || "kg"})</p>
      <p><strong>Cantidad / Kg:</strong> ${fmtNum(v.kilos, 2)}</p>
      <p><strong>Total / Resta:</strong> <strong>${fmtUSD(v.totalVentaNetoUsd)}</strong> / ${fmtUSD(v.restaUsd)}</p>
      <p><strong>GeoUbicación:</strong> ${v.ubicacion || (v.lat && v.lng ? `${v.lat}, ${v.lng}` : "—")}</p>
    `;
  } else if (tipo === "proveedor") {
    const p = (AppState.proveedores || []).find((x) => x.id === id);
    if (!p) return;
    if (tituloEl) tituloEl.textContent = `Proveedor · ${p.nombreTienda}`;
    if (subEl) subEl.textContent = `ID: ${p.id}`;
    destinoRuta = { titulo: `Proveedor: ${p.nombreTienda}`, lat: Number(p.lat), lng: Number(p.lng) };
    html = `
      <p><strong>Nombre:</strong> ${p.nombreTienda}</p>
      <p><strong>Teléfono:</strong> ${p.telefono || "—"}</p>
      <p><strong>Rubros:</strong> ${(p.productos || []).join(", ") || "Todos"}</p>
      <p><strong>Coordenadas:</strong> ${p.lat ?? "—"}, ${p.lng ?? "—"}</p>
    `;
  } else if (tipo === "cliente") {
    const c = (AppState.clientes || []).find((x) => x.id === id);
    if (!c) return;
    if (tituloEl) tituloEl.textContent = `Comprador · ${c.nombreApellidos}`;
    if (subEl) subEl.textContent = `ID: ${c.id}`;
    destinoRuta = { titulo: `Comprador: ${c.nombreApellidos}`, lat: Number(c.lat), lng: Number(c.lng) };
    html = `
      <p><strong>Nombre:</strong> ${c.nombreApellidos}</p>
      <p><strong>Cédula / RIF:</strong> ${c.cedula || "—"}</p>
      <p><strong>Teléfono:</strong> ${c.telefono || "—"}</p>
      <p><strong>Coordenadas:</strong> ${c.lat ?? "—"}, ${c.lng ?? "—"}</p>
    `;
  }

  cuerpoEl.innerHTML = html;
  if (btnRuta) {
    btnRuta.onclick = () => {
      modal.classList.remove("open");
      if (destinoRuta) {
        window.trazarRutaDesdeMediador(destinoRuta);
      }
    };
  }
  modal.classList.add("open");
};

async function enviarOperacionAlBackend(payload) {
  if (!CONFIG.API_URL || !navigator.onLine) {
    encolarOperacionOffline(payload);
    return { queued: true };
  }

  try {
    const resp = await fetch(CONFIG.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        ...payload,
        id_usuario: CONFIG.MEDIDOR_ID,
        pin: CONFIG.MEDIDOR_PIN
      })
    });
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    return { ok: true };
  } catch (_) {
    encolarOperacionOffline(payload);
    return { queued: true };
  }
}

async function procesarColaPendiente() {
  actualizarBadgesRed();
  if (!navigator.onLine || !CONFIG.API_URL) return;

  const cola = leerColaPendiente();
  if (!cola.length) return;

  const restantes = [];
  for (const op of cola) {
    try {
      const resp = await fetch(CONFIG.API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          ...op,
          id_usuario: CONFIG.MEDIDOR_ID,
          pin: CONFIG.MEDIDOR_PIN
        })
      });
      if (!resp.ok) restantes.push(op);
    } catch (_) {
      restantes.push(op);
    }
  }

  guardarColaPendiente(restantes);
  if (restantes.length === 0) {
    sincronizarDesdeSheets();
  }
}

window.enfocarCompraEnMapa = function enfocarCompraEnMapa(idCompra) {
  _actividadEnfocadaId = String(idCompra || "").trim();
  const btnMapa = document.querySelector('.nav-btn[data-vista="vista-mapa"]');
  if (btnMapa && !document.getElementById("vista-mapa")?.classList.contains("active")) {
    btnMapa.click();
  }
  actualizarMapaYSubvistas();
};

window.renderCompras = function renderCompras() {
  const tbody = document.getElementById("compras-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.compras || []).forEach((c) => {
    const tr = document.createElement("tr");
    tr.title = `Compra ${c.id} · ${c.proveedorNombre} · ${c.producto} · ${fmtUSD(c.totalUsd)}`;
    tr.innerHTML = `
      <td>
        <div><strong>${c.time || c.fecha || "—"}</strong></div>
        <div class="muted">${c.ubicacion || (c.lat && c.lng ? `${c.lat}, ${c.lng}` : "—")}</div>
      </td>
      <td>${c.proveedorNombre || "Proveedor"}</td>
      <td>
        <div><strong>${c.producto}</strong></div>
        <div class="muted">${c.id}</div>
      </td>
      <td>${c.unidad || "Piezas"} · ${fmtNum(c.cantidad, 0)} und · <strong>${fmtNum(c.kgTotales, 2)} kg</strong></td>
      <td>${fmtUSD(c.precioCompraUsd)} / <strong>${fmtUSD(c.totalUsd)}</strong></td>
      <td style="white-space:nowrap;">
        <button type="button" class="btn-secondary-outline btn-det-cmp">Detalles</button>
        <button type="button" class="btn-secondary-outline btn-ver-mapa">Ver en Mapa</button>
        <button type="button" class="btn-danger-outline btn-del-cmp">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-det-cmp")?.addEventListener("click", () => {
      window.abrirDetalleActividad("compra", c.id);
    });
    tr.querySelector(".btn-ver-mapa")?.addEventListener("click", () => {
      window.enfocarCompraEnMapa(c.id);
    });
    tr.querySelector(".btn-del-cmp")?.addEventListener("click", () => {
      if (!confirm(`¿Eliminar compra "${c.id}"?`)) return;
      AppState.compras = AppState.compras.filter((x) => x.id !== c.id);
      saveState();
      renderTodo();
    });
    tbody.appendChild(tr);
  });
};

window.renderVentas = function renderVentas() {
  const tbody = document.getElementById("ventas-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.ventas || []).forEach((v) => {
    const tr = document.createElement("tr");
    tr.title = `Venta ${v.id} · ${v.clienteNombre} · ${v.producto} · ${fmtUSD(v.totalVentaNetoUsd)}`;
    tr.innerHTML = `
      <td>
        <div><strong>${v.time || v.fecha || "—"}</strong></div>
        <div class="muted">${v.ubicacion || (v.lat && v.lng ? `${v.lat}, ${v.lng}` : "—")}</div>
      </td>
      <td>${v.clienteNombre || "Cliente"}</td>
      <td>
        <div><strong>${v.producto}</strong></div>
        <div class="muted">${v.id}</div>
      </td>
      <td>${fmtNum(v.kilos, 2)} · ${v.unidad || "kg"}</td>
      <td><strong>${fmtUSD(v.totalVentaNetoUsd)}</strong></td>
      <td>${fmtUSD(v.restaUsd)}</td>
      <td style="white-space:nowrap;">
        <button type="button" class="btn-secondary-outline btn-det-vta">Detalles</button>
        <button type="button" class="btn-secondary-outline btn-ver-mapa-vta">Ver en Mapa</button>
        <button type="button" class="btn-danger-outline btn-del-vta">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-det-vta")?.addEventListener("click", () => {
      window.abrirDetalleActividad("venta", v.id);
    });
    tr.querySelector(".btn-ver-mapa-vta")?.addEventListener("click", () => {
      window.enfocarCompraEnMapa(v.id);
    });
    tr.querySelector(".btn-del-vta")?.addEventListener("click", () => {
      if (!confirm(`¿Eliminar venta "${v.id}"?`)) return;
      AppState.ventas = AppState.ventas.filter((x) => x.id !== v.id);
      saveState();
      renderTodo();
    });
    tbody.appendChild(tr);
  });
};

window.renderDeposito = function renderDeposito() {
  const tbody = document.getElementById("deposito-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  const rubros = getNombresRubrosMercancia();
  rubros.forEach((rubro) => {
    const comprado = (AppState.compras || [])
      .filter((c) => String(c.producto || "").toLowerCase() === rubro.toLowerCase())
      .reduce((acc, c) => acc + (Number(c.kgTotales) || 0), 0);

    const vendido = (AppState.ventas || [])
      .filter((v) => String(v.producto || "").toLowerCase() === rubro.toLowerCase())
      .reduce((acc, v) => acc + (Number(v.kilos) || 0), 0);

    const merma = (AppState.mermas || [])
      .filter((m) => String(m.producto || "").toLowerCase() === rubro.toLowerCase())
      .reduce((acc, m) => acc + (Number(m.kg) || 0), 0);

    const disponible = comprado - vendido - merma;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${rubro}</strong></td>
      <td>${fmtNum(comprado, 2)} kg</td>
      <td>${fmtNum(vendido, 2)} kg</td>
      <td>${fmtNum(merma, 2)} kg</td>
      <td><strong>${fmtNum(disponible, 2)} kg</strong></td>
    `;
    tbody.appendChild(tr);
  });
};

window.renderBalance = function renderBalance() {
  const totalCompras = (AppState.compras || []).reduce((acc, c) => acc + (Number(c.totalUsd) || 0), 0);
  const totalVentas = (AppState.ventas || []).reduce((acc, v) => acc + (Number(v.totalVentaNetoUsd) || 0), 0);
  const totalGastos = (AppState.gastos || []).reduce((acc, g) => acc + (Number(g.montoUsd) || 0), 0);

  const elC = document.getElementById("bal-compras");
  const elV = document.getElementById("bal-ventas");
  const elG = document.getElementById("bal-gastos");

  if (elC) elC.textContent = fmtUSD(totalCompras);
  if (elV) elV.textContent = fmtUSD(totalVentas);
  if (elG) elG.textContent = fmtUSD(totalGastos);

  const tbody = document.getElementById("gastos-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";
  (AppState.gastos || []).forEach((g) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${g.fecha || hoyISO()}</td>
      <td>${g.concepto}</td>
      <td><strong>${fmtUSD(g.montoUsd)}</strong></td>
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
    div.innerHTML = `<div>${m.texto}</div><div class="muted" style="font-size:11px;margin-top:4px;">${m.hora || ""}</div>`;
    box.appendChild(div);
  });
  box.scrollTop = box.scrollHeight;
};

window.renderReclamos = function renderReclamos() {
  const tbody = document.getElementById("reclamos-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";
  (AppState.reclamos || []).forEach((r) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${r.fecha || hoyISO()}</td>
      <td>${r.clienteNombre || "Cliente"}</td>
      <td>${r.motivo}</td>
      <td>${fmtUSD(r.montoUsd)}</td>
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
      <td><strong>${v.placa}</strong></td>
      <td>${v.modelo || "—"}</td>
      <td>${v.poliza || "—"}</td>
      <td>${v.vencimiento || "—"}</td>
      <td><span class="semaforo semaforo-verde">${v.estado || "Vigente"}</span></td>
    `;
    tbody.appendChild(tr);
  });
};

function asegurarMapaLeaflet() {
  const mapEl = document.getElementById("map");
  if (!mapEl || typeof L === "undefined") return null;

  if (!_mapaLeaflet) {
    const centro = AppState.mediadorCoords || AppState.coords || { lat: 9.9115, lng: -67.3536 };
    _mapaLeaflet = L.map("map").setView([centro.lat, centro.lng], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap"
    }).addTo(_mapaLeaflet);
    _capaMarcadores = L.layerGroup().addTo(_mapaLeaflet);
  }

  setTimeout(() => {
    _mapaLeaflet?.invalidateSize();
  }, 120);

  return _mapaLeaflet;
}

window.actualizarMapaYSubvistas = function actualizarMapaYSubvistas() {
  const mapa = asegurarMapaLeaflet();
  const tbodyMapa = document.getElementById("mapa-compras-tbody");

  const tipoFiltro = document.getElementById("mapa-filtro-tipo")?.value || "todos";
  const desde = document.getElementById("mapa-fecha-desde")?.value || "";
  const hasta = document.getElementById("mapa-fecha-hasta")?.value || "";
  const modoProv = document.getElementById("mapa-modo-prov")?.value || "todos";
  const modoCli = document.getElementById("mapa-modo-cli")?.value || "todos";

  const provUnoId = document.getElementById("mapa-prov-uno")?.value || "";
  const provVariosIds = Array.from(document.getElementById("mapa-prov-algunos")?.selectedOptions || []).map(
    (o) => o.value
  );
  const cliUnoId = document.getElementById("mapa-cli-uno")?.value || "";
  const cliVariosIds = Array.from(document.getElementById("mapa-cli-algunos")?.selectedOptions || []).map(
    (o) => o.value
  );

  const dentroRango = (fechaStr) => {
    const f = String(fechaStr || "").slice(0, 10);
    if (!f) return true;
    if (desde && f < desde) return false;
    if (hasta && f > hasta) return false;
    return true;
  };

  const pasaFiltroProv = (provId) => {
    if (modoProv === "ninguno") return false;
    if (modoProv === "uno") return !provUnoId || provId === provUnoId;
    if (modoProv === "algunos") return provVariosIds.length === 0 || provVariosIds.includes(provId);
    return true;
  };

  const pasaFiltroCli = (cliId) => {
    if (modoCli === "ninguno") return false;
    if (modoCli === "uno") return !cliUnoId || cliId === cliUnoId;
    if (modoCli === "algunos") return cliVariosIds.length === 0 || cliVariosIds.includes(cliId);
    return true;
  };

  const puntos = [];

  if (tipoFiltro === "todos" || tipoFiltro === "proveedores") {
    (AppState.proveedores || []).forEach((p) => {
      if (!pasaFiltroProv(p.id)) return;
      if (typeof p.lat === "number" && typeof p.lng === "number") {
        puntos.push({
          id: p.id,
          tipo: "Proveedor",
          subtipo: "proveedor",
          fecha: "",
          contraparte: p.nombreTienda,
          rubroKg: (p.productos || []).join(", ") || "Rubros",
          total: 0,
          lat: p.lat,
          lng: p.lng
        });
      }
    });
  }

  if (tipoFiltro === "todos" || tipoFiltro === "compradores") {
    (AppState.clientes || []).forEach((c) => {
      if (!pasaFiltroCli(c.id)) return;
      if (typeof c.lat === "number" && typeof c.lng === "number") {
        puntos.push({
          id: c.id,
          tipo: "Comprador",
          subtipo: "cliente",
          fecha: "",
          contraparte: c.nombreApellidos,
          rubroKg: (c.productos || []).join(", ") || "Rubros",
          total: 0,
          lat: c.lat,
          lng: c.lng
        });
      }
    });
  }

  if (tipoFiltro === "todos" || tipoFiltro === "compras") {
    (AppState.compras || []).forEach((c) => {
      if (!dentroRango(c.fecha)) return;
      if (!pasaFiltroProv(c.proveedorId)) return;
      if (typeof c.lat === "number" && typeof c.lng === "number") {
        puntos.push({
          id: c.id,
          tipo: "Compra",
          subtipo: "compra",
          fecha: c.time || c.fecha || "",
          contraparte: c.proveedorNombre || "Proveedor",
          rubroKg: `${c.producto} · ${fmtNum(c.kgTotales, 2)} kg`,
          total: Number(c.totalUsd) || 0,
          lat: c.lat,
          lng: c.lng
        });
      }
    });
  }

  if (tipoFiltro === "todos" || tipoFiltro === "ventas") {
    (AppState.ventas || []).forEach((v) => {
      if (!dentroRango(v.fecha)) return;
      if (!pasaFiltroCli(v.clienteId)) return;
      if (typeof v.lat === "number" && typeof v.lng === "number") {
        puntos.push({
          id: v.id,
          tipo: "Venta",
          subtipo: "venta",
          fecha: v.time || v.fecha || "",
          contraparte: v.clienteNombre || "Cliente",
          rubroKg: `${v.producto} · ${fmtNum(v.kilos, 2)}`,
          total: Number(v.totalVentaNetoUsd) || 0,
          lat: v.lat,
          lng: v.lng
        });
      }
    });
  }

  if (tbodyMapa) {
    tbodyMapa.innerHTML = "";
    puntos.forEach((pt) => {
      const tr = document.createElement("tr");
      if (_actividadEnfocadaId && pt.id === _actividadEnfocadaId) {
        tr.style.background = "#fef9c3";
      }
      tr.innerHTML = `
        <td><strong>${pt.id}</strong></td>
        <td>${pt.tipo}${pt.fecha ? `<div class="muted">${pt.fecha}</div>` : ""}</td>
        <td>${pt.contraparte}</td>
        <td>${pt.rubroKg}</td>
        <td>${pt.total > 0 ? fmtUSD(pt.total) : "—"}</td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn-secondary-outline btn-m-det">Detalles</button>
          <button type="button" class="btn-secondary-outline btn-m-ruta">Ruta GPS</button>
        </td>
      `;
      tr.querySelector(".btn-m-det")?.addEventListener("click", () => {
        window.abrirDetalleActividad(pt.subtipo, pt.id);
      });
      tr.querySelector(".btn-m-ruta")?.addEventListener("click", () => {
        window.trazarRutaDesdeMediador({
          titulo: `${pt.tipo}: ${pt.contraparte}`,
          lat: pt.lat,
          lng: pt.lng
        });
      });
      tbodyMapa.appendChild(tr);
    });
  }

  if (mapa && _capaMarcadores) {
    _capaMarcadores.clearLayers();
    if (_lineaRuta) {
      mapa.removeLayer(_lineaRuta);
      _lineaRuta = null;
    }

    const bounds = [];

    if (AppState.mediadorCoords && typeof AppState.mediadorCoords.lat === "number") {
      const mLat = Number(AppState.mediadorCoords.lat);
      const mLng = Number(AppState.mediadorCoords.lng);
      L.circleMarker([mLat, mLng], {
        radius: 9,
        color: "#111827",
        weight: 2,
        fillColor: "#eab308",
        fillOpacity: 1
      })
        .bindPopup("<strong>Mediador (GPS Actual)</strong>")
        .addTo(_capaMarcadores);
      bounds.push([mLat, mLng]);
    }

    puntos.forEach((pt) => {
      const esEnfocado = _actividadEnfocadaId && pt.id === _actividadEnfocadaId;
      const color =
        pt.subtipo === "compra"
          ? "#16a34a"
          : pt.subtipo === "venta"
            ? "#2563eb"
            : pt.subtipo === "proveedor"
              ? "#d97706"
              : "#7c3aed";

      const marker = L.circleMarker([pt.lat, pt.lng], {
        radius: esEnfocado ? 11 : 7,
        color: esEnfocado ? "#111827" : color,
        weight: esEnfocado ? 3 : 2,
        fillColor: color,
        fillOpacity: 0.85
      }).addTo(_capaMarcadores);

      marker.bindTooltip(`${pt.tipo}: ${pt.contraparte}`);
      marker.on("click", () => {
        window.abrirDetalleActividad(pt.subtipo, pt.id);
      });

      bounds.push([pt.lat, pt.lng]);
    });

    if (
      _destinoRutaActivo &&
      AppState.mediadorCoords &&
      typeof AppState.mediadorCoords.lat === "number"
    ) {
      const origen = [Number(AppState.mediadorCoords.lat), Number(AppState.mediadorCoords.lng)];
      const dest = [Number(_destinoRutaActivo.lat), Number(_destinoRutaActivo.lng)];
      _lineaRuta = L.polyline([origen, dest], {
        color: "#dc2626",
        weight: 4,
        dashArray: "8, 6"
      }).addTo(mapa);
      bounds.push(dest);
    }

    if (bounds.length > 0) {
      mapa.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
    }
  }
};

window.renderTodo = function renderTodo() {
  asegurarCatalogosBase();
  refrescarSelectsCompraVenta();
  renderMercancia();
  renderProveedores();
  renderClientes();
  renderCompras();
  renderVentas();
  renderDeposito();
  renderBalance();
  renderChat();
  renderReclamos();
  renderVehiculos();
  calcularCompraEnVivo();
  tickRelojEnVivo();
  actualizarMapaYSubvistas();
};

window.sincronizarDesdeSheets = async function sincronizarDesdeSheets() {
  if (!CONFIG.API_URL || !navigator.onLine) return;
  try {
    const resp = await fetch(`${CONFIG.API_URL}?action=estado_completo`);
    if (!resp.ok) return;
    const data = await resp.json();
    if (!data || typeof data !== "object") return;

    ["compras", "ventas", "proveedores", "clientes", "gastos", "reclamos", "vehiculos", "mensajes", "mermas"].forEach(
      (campo) => {
        if (Array.isArray(data[campo]) && data[campo].length > 0) {
          AppState[campo] = data[campo];
        }
      }
    );

    if (Array.isArray(data.catalogoMercancia) && data.catalogoMercancia.length > 0) {
      AppState.catalogoMercancia = data.catalogoMercancia;
    }

    rescatarRespaldoSiEstaVacio();
    saveState();
    renderTodo();
  } catch (_) {}
};

function initNavegacion() {
  const btns = document.querySelectorAll(".nav-btn");
  const vistas = document.querySelectorAll(".vista");
  const tituloTopbar = document.getElementById("topbar-titulo-vista");

  btns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-vista");
      if (!targetId) return;

      btns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      vistas.forEach((v) => v.classList.remove("active"));
      document.getElementById(targetId)?.classList.add("active");

      if (tituloTopbar) {
        tituloTopbar.textContent = btn.textContent.trim();
      }

      if (targetId === "vista-mapa") {
        actualizarMapaYSubvistas();
      }
    });
  });

  document.getElementById("btn-menu-toggle")?.addEventListener("click", () => {
    const sb = document.getElementById("sidebar-nav");
    if (!sb) return;
    sb.style.display = sb.style.display === "none" ? "" : "none";
  });

  document.getElementById("btn-bloquear-app")?.addEventListener("click", () => {
    const pin = prompt("Ingrese el PIN de acceso para desbloquear:");
    if (pin !== null && pin !== (AppState.pinAcceso || "1234")) {
      alert("PIN incorrecto.");
    }
  });

  document.getElementById("btn-cerrar-detalle")?.addEventListener("click", () => {
    document.getElementById("modal-detalle-actividad")?.classList.remove("open");
  });
}

function configurarEventosModalRubro() {
  if (window.__modalRubroDelegacionLista) return;
  window.__modalRubroDelegacionLista = true;

  document.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    if (target.closest("#btn-agregar-unidad-compra")) {
      e.preventDefault();
      agregarUnidadEscritaEnModal("compra");
      return;
    }

    if (target.closest("#btn-agregar-unidad-venta")) {
      e.preventDefault();
      agregarUnidadEscritaEnModal("venta");
      return;
    }

    if (target.closest("#btn-cerrar-rubro")) {
      e.preventDefault();
      document.getElementById("modal-rubro")?.classList.remove("open");
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const active = document.activeElement;
    if (!active) return;

    if (active.id === "rubro-nueva-unidad-compra") {
      e.preventDefault();
      agregarUnidadEscritaEnModal("compra");
    } else if (active.id === "rubro-nueva-unidad-venta") {
      e.preventDefault();
      agregarUnidadEscritaEnModal("venta");
    }
  });

  document.addEventListener("input", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target || target.id !== "rubro-nombre") return;
    const esQuesoDuro = String(target.value || "").trim().toLowerCase() === "queso duro";
    if (esQuesoDuro) {
      _unidadesCompraTemporales = ["Paño"];
    }
    pintarChecksModalRubro(esQuesoDuro);
  });

  document.addEventListener("submit", (e) => {
    const form = e.target instanceof HTMLFormElement ? e.target : null;
    if (!form || form.id !== "form-rubro") return;
    e.preventDefault();

    if ((document.getElementById("rubro-nueva-unidad-compra")?.value || "").trim()) {
      agregarUnidadEscritaEnModal("compra");
    }
    if ((document.getElementById("rubro-nueva-unidad-venta")?.value || "").trim()) {
      agregarUnidadEscritaEnModal("venta");
    }

    const nombre = (document.getElementById("rubro-nombre")?.value || "").trim();
    if (!nombre) return;

    const esQuesoDuro = nombre.toLowerCase() === "queso duro";

    const uCompra = Array.from(
      document.querySelectorAll('#rubro-checks-compra input[type="checkbox"]:checked')
    ).map((cb) => cb.value);

    const uVentaMarcadas = Array.from(
      document.querySelectorAll('#rubro-checks-venta input[type="checkbox"]:checked')
    ).map((cb) => cb.value);

    const uVentaFinal = normalizarListaUnidades([
      ...uVentaMarcadas,
      ...(esQuesoDuro ? [] : uCompra)
    ]);
    const permiteDetallado = uVentaFinal.some((u) => u.toLowerCase().includes("kg"));

    if (_rubroEditandoNombre && _rubroEditandoNombre.toLowerCase() !== nombre.toLowerCase()) {
      AppState.catalogoMercancia = (AppState.catalogoMercancia || []).filter(
        (r) => String(r.nombre || "").trim().toLowerCase() !== _rubroEditandoNombre.toLowerCase()
      );
    }

    registrarRubroEnCatalogo(
      nombre,
      uCompra.length ? uCompra : ["Paño"],
      uVentaFinal.length ? uVentaFinal : ["Paño", "kg detallados"],
      permiteDetallado
    );

    _rubroEditandoNombre = "";
    _unidadesCompraTemporales = [];
    _unidadesVentaTemporales = [];
    document.getElementById("modal-rubro")?.classList.remove("open");
  });
}

function initFormulariosSecundarios() {
  document.getElementById("btn-add-rubro")?.addEventListener("click", () => window.abrirModalNuevoRubro());
  document.getElementById("btn-prov-add-rubro")?.addEventListener("click", () => window.abrirModalNuevoRubro());
  document.getElementById("btn-cli-add-rubro")?.addEventListener("click", () => window.abrirModalNuevoRubro());
  document.getElementById("btn-cmp-add-rubro")?.addEventListener("click", () => window.abrirModalNuevoRubro());

  configurarEventosModalRubro();

  document.getElementById("form-proveedor")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nombreTienda = (document.getElementById("prov-nombre")?.value || "").trim();
    if (!nombreTienda) return;
    const telefono = (document.getElementById("prov-telefono")?.value || "").trim();
    const productos = Array.from(
      document.querySelectorAll('#prov-productos-checklist input[type="checkbox"]:checked')
    ).map((cb) => cb.value);

    const geo = await capturarGeolocalizacionActual();
    const nuevo = {
      id: uid("prov"),
      nombreTienda,
      telefono,
      productos,
      lat: geo.lat,
      lng: geo.lng
    };

    AppState.proveedores.push(nuevo);
    saveState();
    e.target.reset();
    renderTodo();
    await enviarOperacionAlBackend({ action: "crear_proveedor", data: nuevo });
  });

  document.getElementById("form-cliente")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nombreApellidos = (document.getElementById("cli-nombre")?.value || "").trim();
    if (!nombreApellidos) return;
    const cedula = (document.getElementById("cli-cedula")?.value || "").trim();
    const telefono = (document.getElementById("cli-telefono")?.value || "").trim();
    const productos = Array.from(
      document.querySelectorAll('#cli-productos-checklist input[type="checkbox"]:checked')
    ).map((cb) => cb.value);

    const geo = await capturarGeolocalizacionActual();
    const nuevo = {
      id: uid("cli"),
      nombreApellidos,
      cedula,
      telefono,
      productos,
      lat: geo.lat,
      lng: geo.lng
    };

    AppState.clientes.push(nuevo);
    saveState();
    e.target.reset();
    renderTodo();
    await enviarOperacionAlBackend({ action: "crear_cliente", data: nuevo });
  });

  ["cmp-cantidad", "cmp-kg-unidad", "cmp-precio-unidad"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", calcularCompraEnVivo);
  });

  document.getElementById("cmp-producto")?.addEventListener("change", () => {
    refrescarSelectsCompraVenta();
    calcularCompraEnVivo();
  });

  document.getElementById("vta-producto")?.addEventListener("change", () => {
    refrescarSelectsCompraVenta();
  });

  document.getElementById("cmp-foto")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    const prevImg = document.getElementById("cmp-foto-preview");
    if (!file) {
      _fotoCompraDataUrl = "";
      if (prevImg) {
        prevImg.src = "";
        prevImg.style.display = "none";
      }
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      _fotoCompraDataUrl = String(reader.result || "");
      if (prevImg) {
        prevImg.src = _fotoCompraDataUrl;
        prevImg.style.display = "block";
      }
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("form-compra")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const provId = document.getElementById("cmp-proveedor")?.value || "";
    const provObj = (AppState.proveedores || []).find((p) => p.id === provId);
    const proveedorNombre = provObj ? provObj.nombreTienda : "Proveedor general";
    const producto = document.getElementById("cmp-producto")?.value || "Queso Arepero";
    const unidad = document.getElementById("cmp-unidad")?.value || "Piezas";
    const calc = calcularCompraEnVivo();

    const geo = await capturarGeolocalizacionActual();
    const timeStr = ahoraAeropuerto();
    const inpUbi = document.getElementById("cmp-ubicacion");
    const inpTime = document.getElementById("cmp-time");
    if (inpUbi) inpUbi.value = geo.zona;
    if (inpTime) inpTime.value = timeStr;

    const nuevaCompra = {
      id: uid("cmp"),
      fecha: hoyISO(),
      time: timeStr,
      proveedorId: provId,
      proveedorNombre,
      producto,
      unidad,
      cantidad: calc.cantidad,
      kgPorUnidad: calc.kgPorUnidad,
      kgTotales: calc.pesoTotalKg,
      precioCompraUsd: calc.precioUnidad,
      totalUsd: calc.totalCompraUsd,
      ubicacion: geo.zona,
      lat: geo.lat,
      lng: geo.lng,
      fotoDataUrl: _fotoCompraDataUrl || ""
    };

    AppState.compras.unshift(nuevaCompra);
    saveState();

    _fotoCompraDataUrl = "";
    const prevImg = document.getElementById("cmp-foto-preview");
    if (prevImg) {
      prevImg.src = "";
      prevImg.style.display = "none";
    }
    const inpFoto = document.getElementById("cmp-foto");
    if (inpFoto) inpFoto.value = "";

    renderTodo();
    await enviarOperacionAlBackend({ action: "crear_compra", data: nuevaCompra });
  });

  document.getElementById("form-venta")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const cliId = document.getElementById("vta-cliente")?.value || "";
    const cliObj = (AppState.clientes || []).find((c) => c.id === cliId);
    const clienteNombre = cliObj ? cliObj.nombreApellidos : "Cliente general";
    const producto = document.getElementById("vta-producto")?.value || "Queso Arepero";
    const unidad = document.getElementById("vta-unidad")?.value || "kg detallados";
    const kilos = Number(document.getElementById("vta-kilos")?.value || 0) || 0;
    const precio = Number(document.getElementById("vta-precio")?.value || 0) || 0;
    const abono = Number(document.getElementById("vta-abono")?.value || 0) || 0;

    const totalVentaNetoUsd = kilos * precio;
    const restaUsd = Math.max(0, totalVentaNetoUsd - abono);

    const geo = await capturarGeolocalizacionActual();
    const timeStr = ahoraAeropuerto();
    const inpUbi = document.getElementById("vta-ubicacion");
    const inpTime = document.getElementById("vta-time");
    if (inpUbi) inpUbi.value = geo.zona;
    if (inpTime) inpTime.value = timeStr;

    const nuevaVenta = {
      id: uid("vta"),
      fecha: hoyISO(),
      time: timeStr,
      clienteId: cliId,
      clienteNombre,
      producto,
      unidad,
      kilos,
      precioUsd: precio,
      abonoUsd: abono,
      totalVentaNetoUsd,
      restaUsd,
      ubicacion: geo.zona,
      lat: geo.lat,
      lng: geo.lng
    };

    AppState.ventas.unshift(nuevaVenta);
    saveState();
    renderTodo();
    await enviarOperacionAlBackend({ action: "crear_venta", data: nuevaVenta });
  });

  document.getElementById("form-gasto")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const concepto = (document.getElementById("gst-concepto")?.value || "").trim();
    const montoUsd = Number(document.getElementById("gst-monto")?.value || 0) || 0;
    if (!concepto) return;

    const nuevo = {
      id: uid("gst"),
      fecha: hoyISO(),
      concepto,
      montoUsd
    };
    AppState.gastos.unshift(nuevo);
    saveState();
    e.target.reset();
    renderTodo();
    await enviarOperacionAlBackend({ action: "crear_gasto", data: nuevo });
  });

  document.getElementById("form-chat")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const inp = document.getElementById("chat-input");
    const texto = (inp?.value || "").trim();
    if (!texto) return;

    const msg = {
      id: uid("msg"),
      texto,
      hora: ahoraAeropuerto(),
      propio: true
    };
    AppState.mensajes.push(msg);
    saveState();
    if (inp) inp.value = "";
    renderChat();
    await enviarOperacionAlBackend({ action: "enviar_mensaje", data: msg });
  });

  document.getElementById("form-reclamo")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const cliId = document.getElementById("rec-cliente")?.value || "";
    const cliObj = (AppState.clientes || []).find((c) => c.id === cliId);
    const motivo = (document.getElementById("rec-motivo")?.value || "").trim();
    const montoUsd = Number(document.getElementById("rec-monto")?.value || 0) || 0;
    if (!motivo) return;

    const nuevo = {
      id: uid("rec"),
      fecha: hoyISO(),
      clienteId: cliId,
      clienteNombre: cliObj ? cliObj.nombreApellidos : "Cliente",
      motivo,
      montoUsd,
      estado: "Abierto"
    };
    AppState.reclamos.unshift(nuevo);
    saveState();
    e.target.reset();
    renderReclamos();
    await enviarOperacionAlBackend({ action: "crear_reclamo", data: nuevo });
  });

  document.getElementById("form-vehiculo")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const placa = (document.getElementById("veh-placa")?.value || "").trim().toUpperCase();
    const modelo = (document.getElementById("veh-modelo")?.value || "").trim();
    const poliza = (document.getElementById("veh-poliza")?.value || "").trim();
    const vencimiento = document.getElementById("veh-vencimiento")?.value || "";
    if (!placa) return;

    const nuevo = {
      id: uid("veh"),
      placa,
      modelo,
      poliza,
      vencimiento,
      estado: "Vigente"
    };
    AppState.vehiculos.unshift(nuevo);
    saveState();
    e.target.reset();
    renderVehiculos();
    await enviarOperacionAlBackend({ action: "crear_vehiculo", data: nuevo });
  });

  const actualizarVisibilidadSelectsMapa = () => {
    const mProv = document.getElementById("mapa-modo-prov")?.value || "todos";
    const mCli = document.getElementById("mapa-modo-cli")?.value || "todos";

    const wProvUno = document.getElementById("mapa-wrap-prov-uno");
    const wProvAlg = document.getElementById("mapa-wrap-prov-algunos");
    const wCliUno = document.getElementById("mapa-wrap-cli-uno");
    const wCliAlg = document.getElementById("mapa-wrap-cli-algunos");

    if (wProvUno) wProvUno.style.display = mProv === "uno" ? "" : "none";
    if (wProvAlg) wProvAlg.style.display = mProv === "algunos" ? "" : "none";
    if (wCliUno) wCliUno.style.display = mCli === "uno" ? "" : "none";
    if (wCliAlg) wCliAlg.style.display = mCli === "algunos" ? "" : "none";
  };

  document.getElementById("mapa-modo-prov")?.addEventListener("change", actualizarVisibilidadSelectsMapa);
  document.getElementById("mapa-modo-cli")?.addEventListener("change", actualizarVisibilidadSelectsMapa);
  document.getElementById("mapa-filtro-tipo")?.addEventListener("change", actualizarMapaYSubvistas);
  document.getElementById("btn-mapa-aplicar")?.addEventListener("click", actualizarMapaYSubvistas);

  document.getElementById("btn-mapa-limpiar")?.addEventListener("click", () => {
    _actividadEnfocadaId = "";
    _destinoRutaActivo = null;
    ["mapa-fecha-desde", "mapa-fecha-hasta"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    const fTipo = document.getElementById("mapa-filtro-tipo");
    const mProv = document.getElementById("mapa-modo-prov");
    const mCli = document.getElementById("mapa-modo-cli");
    if (fTipo) fTipo.value = "todos";
    if (mProv) mProv.value = "todos";
    if (mCli) mCli.value = "todos";
    actualizarVisibilidadSelectsMapa();
    const badgeEl = document.getElementById("ruta-estimacion-badge");
    const infoEl = document.getElementById("ruta-destino-info");
    if (badgeEl) badgeEl.textContent = "Distancia: — · Tiempo: —";
    if (infoEl) infoEl.textContent = 'Seleccione un destino o pulse "Ruta GPS" en cualquier compra, venta, proveedor o comprador.';
    actualizarMapaYSubvistas();
  });

  document.getElementById("btn-gps-mediador")?.addEventListener("click", async () => {
    const geo = await capturarGeolocalizacionActual();
    const coordsEl = document.getElementById("ruta-mediador-coords");
    if (coordsEl) coordsEl.textContent = `Ubicación mediador: ${geo.lat.toFixed(5)}, ${geo.lng.toFixed(5)}`;
    actualizarMapaYSubvistas();
  });
}

window.limpiarCacheRapido = async function limpiarCacheRapido({ conservarRespaldo = true } = {}) {
  try {
    Object.keys(localStorage).forEach((k) => {
      if (!conservarRespaldo || k !== STORAGE_KEY_BACKUP) {
        localStorage.removeItem(k);
      }
    });
  } catch (_) {}

  try {
    sessionStorage.clear();
  } catch (_) {}

  if ("caches" in window) {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    } catch (_) {}
  }

  if ("serviceWorker" in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    } catch (_) {}
  }

  console.log("Caché limpiada. Recargando...");
  location.reload();
};

document.addEventListener("DOMContentLoaded", () => {
  cargarStateLocal();
  rescatarRespaldoSiEstaVacio();
  asegurarCatalogosBase();
  saveState();

  configurarEventosModalRubro();
  initNavegacion();
  initFormulariosSecundarios();
  actualizarBadgesRed();
  renderTodo();

  capturarGeolocalizacionActual().then((geo) => {
    const coordsEl = document.getElementById("ruta-mediador-coords");
    if (coordsEl) coordsEl.textContent = `Ubicación mediador: ${geo.lat.toFixed(5)}, ${geo.lng.toFixed(5)}`;
    actualizarMapaYSubvistas();
  });

  setInterval(tickRelojEnVivo, 1000);
  window.addEventListener("online", () => {
    actualizarBadgesRed();
    procesarColaPendiente();
  });
  window.addEventListener("offline", actualizarBadgesRed);

  if (CONFIG.API_URL && navigator.onLine) {
    procesarColaPendiente().then(() => sincronizarDesdeSheets());
  }
});
