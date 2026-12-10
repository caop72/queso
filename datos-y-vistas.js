(function (global) {
  "use strict";

  const STORAGE_KEY = "LA_QUESERA_ESTADO_V1";

  const CONFIG = {
    SHEETS_API_URL: global.SHEETS_API_URL || ""
  };

  const AppState = {
    mercancia: [],
    proveedores: [],
    compras: [],
    deposito: [],
    clientes: [],
    ventas: [],
    gastos: [],
    mapaCompras: [],
    chat: [],
    reclamos: [],
    vehiculos: []
  };

  function guardarEstadoLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(AppState));
    } catch (err) {
      console.warn("No se pudo guardar en localStorage:", err);
    }
  }

  function cargarEstadoLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return false;
      Object.keys(AppState).forEach((k) => {
        if (Array.isArray(parsed[k])) {
          AppState[k] = parsed[k];
        }
      });
      return true;
    } catch (err) {
      console.warn("Error leyendo localStorage:", err);
      return false;
    }
  }

  function escaparHTML(valor) {
    return String(valor ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatearLista(valor) {
    if (Array.isArray(valor)) {
      return valor.map((x) => String(x).trim()).filter(Boolean).join(", ");
    }
    return String(valor ?? "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean)
      .join(", ");
  }

  function normalizarBool(valor) {
    if (typeof valor === "boolean") return valor;
    const s = String(valor ?? "").trim().toLowerCase();
    return s === "true" || s === "1" || s === "sí" || s === "si" || s === "detallado" || s === "detallado / peso";
  }

  function renderMercanciaDOM() {
    const tbody = document.getElementById("mercancia-tbody");
    if (!tbody) return;

    if (!Array.isArray(AppState.mercancia) || AppState.mercancia.length === 0) {
      tbody.innerHTML = "";
      return;
    }

    tbody.innerHTML = AppState.mercancia
      .map((item, idx) => {
        const id = escaparHTML(item.id || `mrc-${idx + 1}`);
        const nombre = escaparHTML(item.nombre || item.producto || item.rubro || "");
        const compra = escaparHTML(formatearLista(item.unidadesCompra || item.unidades_compra || ""));
        const venta = escaparHTML(formatearLista(item.unidadesVenta || item.unidades_venta || ""));
        const fracc = normalizarBool(
          item.permiteDetallado !== undefined ? item.permiteDetallado : item.fraccionamiento
        )
          ? "Detallado / Peso"
          : "Unidad Cerrada";

        return `
          <tr>
            <td><strong>${nombre}</strong></td>
            <td>${compra}</td>
            <td>${venta}</td>
            <td>${fracc}</td>
            <td>${id}</td>
          </tr>
        `;
      })
      .join("");
  }

  function renderProveedoresDOM() {
    const tbody = document.getElementById("proveedores-tbody");
    if (!tbody) return;
    tbody.innerHTML = AppState.proveedores
      .map((p, idx) => `
        <tr>
          <td>${escaparHTML(p.id || `prv-${idx + 1}`)}</td>
          <td><strong>${escaparHTML(p.nombre || p.razonSocial || "")}</strong></td>
          <td>${escaparHTML(p.telefono || "")}</td>
          <td>${escaparHTML(p.ubicacion || p.direccion || "")}</td>
        </tr>
      `)
      .join("");
  }

  function renderComprasDOM() {
    const tbody = document.getElementById("compras-tbody");
    if (!tbody) return;
    tbody.innerHTML = AppState.compras
      .map((c) => `
        <tr>
          <td>${escaparHTML(c.fecha || "")}</td>
          <td><strong>${escaparHTML(c.rubro || c.producto || "")}</strong></td>
          <td>${escaparHTML(c.proveedor || "")}</td>
          <td>${escaparHTML(c.peso || c.cantidad || "")}</td>
          <td>${escaparHTML(c.total || c.monto || "")}</td>
        </tr>
      `)
      .join("");
  }

  function renderDepositoDOM() {
    const tbody = document.getElementById("deposito-tbody");
    if (!tbody) return;
    tbody.innerHTML = AppState.deposito
      .map((d) => `
        <tr>
          <td><strong>${escaparHTML(d.rubro || d.producto || "")}</strong></td>
          <td>${escaparHTML(d.existencia || d.stock || d.kg || "0")}</td>
          <td>${escaparHTML(d.unidad || "Kg")}</td>
          <td>${escaparHTML(d.estado || "Disponible")}</td>
        </tr>
      `)
      .join("");
  }

  function renderClientesDOM() {
    const tbody = document.getElementById("clientes-tbody");
    if (!tbody) return;
    tbody.innerHTML = AppState.clientes
      .map((cl, idx) => `
        <tr>
          <td>${escaparHTML(cl.id || `cli-${idx + 1}`)}</td>
          <td><strong>${escaparHTML(cl.nombre || "")}</strong></td>
          <td>${escaparHTML(cl.telefono || "")}</td>
          <td>${escaparHTML(cl.zona || cl.ubicacion || "")}</td>
        </tr>
      `)
      .join("");
  }

  function renderVentasDOM() {
    const tbody = document.getElementById("ventas-tbody");
    if (!tbody) return;
    tbody.innerHTML = AppState.ventas
      .map((v) => `
        <tr>
          <td>${escaparHTML(v.fecha || "")}</td>
          <td>${escaparHTML(v.cliente || "")}</td>
          <td><strong>${escaparHTML(v.rubro || v.producto || "")}</strong></td>
          <td>${escaparHTML(v.cantidad || v.peso || "")}</td>
          <td>${escaparHTML(v.total || v.monto || "")}</td>
        </tr>
      `)
      .join("");
  }

  function renderGastosDOM() {
    const tbody = document.getElementById("gastos-tbody");
    if (!tbody) return;
    tbody.innerHTML = AppState.gastos
      .map((g) => `
        <tr>
          <td>${escaparHTML(g.fecha || "")}</td>
          <td>${escaparHTML(g.concepto || g.descripcion || "")}</td>
          <td>${escaparHTML(g.categoria || "General")}</td>
          <td>${escaparHTML(g.monto || g.total || "")}</td>
        </tr>
      `)
      .join("");
  }

  function renderMapaComprasDOM() {
    const tbody = document.getElementById("mapa-compras-tbody");
    if (!tbody) return;
    tbody.innerHTML = AppState.mapaCompras
      .map((m) => `
        <tr>
          <td><strong>${escaparHTML(m.punto || m.titulo || m.nombre || "")}</strong></td>
          <td>${escaparHTML(m.lat || m.latitud || "")}</td>
          <td>${escaparHTML(m.lng || m.longitud || "")}</td>
          <td>${escaparHTML(m.detalle || m.descripcion || "")}</td>
        </tr>
      `)
      .join("");
  }

  function renderChatDOM() {
    const cont = document.getElementById("chat-mensajes-lista");
    if (!cont) return;
    cont.innerHTML = AppState.chat
      .map((msg) => `
        <div style="padding:10px 12px;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:8px;background:#f8fafc;">
          <strong>${escaparHTML(msg.autor || "Usuario")}</strong>
          <span style="font-size:12px;color:#64748b;margin-left:8px;">${escaparHTML(msg.hora || msg.fecha || "")}</span>
          <div style="margin-top:4px;">${escaparHTML(msg.texto || msg.mensaje || "")}</div>
        </div>
      `)
      .join("");
  }

  function renderReclamosDOM() {
    const tbody = document.getElementById("reclamos-tbody");
    if (!tbody) return;
    tbody.innerHTML = AppState.reclamos
      .map((r) => `
        <tr>
          <td>${escaparHTML(r.fecha || "")}</td>
          <td>${escaparHTML(r.origen || r.cliente || "")}</td>
          <td>${escaparHTML(r.descripcion || r.motivo || "")}</td>
          <td>${escaparHTML(r.estado || "Abierto")}</td>
        </tr>
      `)
      .join("");
  }

  function renderVehiculosDOM() {
    const tbody = document.getElementById("vehiculos-tbody");
    if (!tbody) return;
    tbody.innerHTML = AppState.vehiculos
      .map((vh) => `
        <tr>
          <td><strong>${escaparHTML(vh.placa || "")}</strong></td>
          <td>${escaparHTML(vh.modelo || vh.unidad || "")}</td>
          <td>${escaparHTML(vh.capacidad || "")}</td>
          <td>${escaparHTML(vh.estado || "Activo")}</td>
        </tr>
      `)
      .join("");
  }

  function renderizarTodo() {
    renderMercanciaDOM();
    renderProveedoresDOM();
    renderComprasDOM();
    renderDepositoDOM();
    renderClientesDOM();
    renderVentasDOM();
    renderGastosDOM();
    renderMapaComprasDOM();
    renderChatDOM();
    renderReclamosDOM();
    renderVehiculosDOM();
  }

  function cargarHojaMercancia(filasMercancia, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasMercancia) || filasMercancia.length === 0) {
      if (!silenciar) {
        renderMercanciaDOM();
      }
      return;
    }
    AppState.mercancia = filasMercancia.slice();
    guardarEstadoLocal();
    renderMercanciaDOM();
  }

  function agregarRubro(nuevoRubro) {
    const nombreLimpio = String(nuevoRubro.nombre || "").trim();
    if (!nombreLimpio) return null;

    const registro = {
      id: nuevoRubro.id || `mrc-${Date.now().toString(36)}`,
      nombre: nombreLimpio,
      unidadesCompra: formatearLista(nuevoRubro.unidadesCompra),
      unidadesVenta: formatearLista(nuevoRubro.unidadesVenta),
      permiteDetallado: normalizarBool(nuevoRubro.permiteDetallado)
    };

    AppState.mercancia.push(registro);
    guardarEstadoLocal();
    renderMercanciaDOM();
    return registro;
  }

  function buscarArregloPorClaves(payload, claves) {
    if (!payload || typeof payload !== "object") return null;
    for (const clave of claves) {
      if (Array.isArray(payload[clave])) return payload[clave];
      const encontrada = Object.keys(payload).find(
        (k) => k.trim().toUpperCase() === clave.trim().toUpperCase()
      );
      if (encontrada && Array.isArray(payload[encontrada])) {
        return payload[encontrada];
      }
    }
    return null;
  }

  function aplicarEstadoDesdeSheets(datos = {}) {
    const fuente = datos && typeof datos === "object" && datos.data && typeof datos.data === "object"
      ? datos.data
      : datos;

    const merc = buscarArregloPorClaves(fuente, ["MERCANCÍA", "MERCANCIA", "mercancia"]);
    if (merc) AppState.mercancia = merc;

    const prov = buscarArregloPorClaves(fuente, ["PROVEEDORES", "proveedores"]);
    if (prov) AppState.proveedores = prov;

    const comp = buscarArregloPorClaves(fuente, ["COMPRAS", "COMPRA", "compras"]);
    if (comp) AppState.compras = comp;

    const dep = buscarArregloPorClaves(fuente, ["DEPÓSITO", "DEPOSITO", "deposito"]);
    if (dep) AppState.deposito = dep;

    const cli = buscarArregloPorClaves(fuente, ["CLIENTES", "CLIENTE", "clientes"]);
    if (cli) AppState.clientes = cli;

    const ven = buscarArregloPorClaves(fuente, ["VENTAS", "VENTA", "ventas"]);
    if (ven) AppState.ventas = ven;

    const gas = buscarArregloPorClaves(fuente, ["GASTOS", "BALANCE", "gastos"]);
    if (gas) AppState.gastos = gas;

    const map = buscarArregloPorClaves(fuente, ["MAPA_COMPRAS", "MAPA", "mapaCompras"]);
    if (map) AppState.mapaCompras = map;

    const cht = buscarArregloPorClaves(fuente, ["CHAT", "chat"]);
    if (cht) AppState.chat = cht;

    const rec = buscarArregloPorClaves(fuente, ["RECLAMOS", "QUEJAS", "reclamos"]);
    if (rec) AppState.reclamos = rec;

    const veh = buscarArregloPorClaves(fuente, ["VEHÍCULOS", "VEHICULOS", "vehiculos"]);
    if (veh) AppState.vehiculos = veh;

    guardarEstadoLocal();
    renderizarTodo();
  }

  async function sincronizarDesdeSheets(urlOverride) {
    const url = urlOverride || CONFIG.SHEETS_API_URL;
    if (!url) {
      cargarEstadoLocal();
      renderizarTodo();
      return AppState;
    }
    const resp = await fetch(url, { cache: "no-store" });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} al consultar Sheets`);
    }
    const json = await resp.json();
    aplicarEstadoDesdeSheets(json);
    return AppState;
  }

  global.AppState = AppState;
  global.CONFIG = CONFIG;
  global.cargarHojaMercancia = cargarHojaMercancia;
  global.agregarRubro = agregarRubro;
  global.aplicarEstadoDesdeSheets = aplicarEstadoDesdeSheets;
  global.sincronizarDesdeSheets = sincronizarDesdeSheets;
  global.renderMercanciaDOM = renderMercanciaDOM;
  global.renderizarTodo = renderizarTodo;
})(window);
