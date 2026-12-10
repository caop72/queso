/* ============================================================================
 * LA QUESERA - datos-y-vistas.js
 * Integración central con Google Sheets, normalización de datos,
 * cruce seguro entre hojas y renderizado directo hacia los <tbody> del DOM.
 * ========================================================================== */

(function (global) {
  "use strict";

  // --------------------------------------------------------------------------
  // 1. UTILIDADES BASE Y PARSERS SEGUROS
  // --------------------------------------------------------------------------
  const parsearDecimalComa =
    typeof global.parsearDecimalComa === "function"
      ? global.parsearDecimalComa
      : function parsearDecimalComaFallback(valor) {
          if (typeof valor === "number") {
            return Number.isFinite(valor) ? valor : null;
          }
          if (valor === null || valor === undefined) return null;
          let s = String(valor).trim();
          if (!s) return null;

          s = s.replace(/[^\d.,-]/g, "").trim();
          if (!s || s === "-" || s === "," || s === ".") return null;

          const tieneComa = s.includes(",");
          const tienePunto = s.includes(".");

          if (tieneComa && tienePunto) {
            if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
              s = s.replace(/\./g, "").replace(",", ".");
            } else {
              s = s.replace(/,/g, "");
            }
          } else if (tieneComa) {
            const partes = s.split(",");
            if (partes.length === 2 && partes[1].length <= 6) {
              s = `${partes[0].replace(/\./g, "")}.${partes[1]}`;
            } else {
              s = s.replace(/,/g, "");
            }
          } else if (tienePunto) {
            const puntos = s.match(/\./g) || [];
            if (puntos.length > 1) {
              s = s.replace(/\./g, "");
            }
          }

          const num = Number(s);
          return Number.isFinite(num) ? num : null;
        };

  const uid =
    typeof global.uid === "function"
      ? global.uid
      : function uidFallback(prefijo = "id") {
          return `${prefijo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
        };

  const hoyISO =
    typeof global.hoyISO === "function"
      ? global.hoyISO
      : function hoyISOFallback() {
          return new Date().toISOString().slice(0, 10);
        };

  const ahoraISO = function ahoraISOFallback() {
    if (typeof global.formatearFechaHoraVivo === "function") {
      return global.formatearFechaHoraVivo();
    }
    return new Date().toISOString().replace("T", " ").slice(0, 19);
  };

  function escaparHtml(texto) {
    return String(texto ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatearNumero(valor, decimales = 2) {
    const n = Number(valor);
    if (!Number.isFinite(n)) return "0";
    return n.toLocaleString("es-VE", {
      minimumFractionDigits: Number.isInteger(n) ? 0 : decimales,
      maximumFractionDigits: decimales
    });
  }

  function formatearUsd(valor) {
    const n = Number(valor);
    const seguro = Number.isFinite(n) ? n : 0;
    return `$${seguro.toLocaleString("es-VE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  }

  function parsearListaOJson(valor) {
    if (Array.isArray(valor)) {
      return valor.map((item) => String(item).trim()).filter(Boolean);
    }
    if (valor === null || valor === undefined) return [];
    const raw = String(valor).trim();
    if (!raw) return [];

    if ((raw.startsWith("[") && raw.endsWith("]")) || (raw.startsWith("{") && raw.endsWith("}"))) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
        if (parsed && typeof parsed === "object") {
          return Object.values(parsed)
            .map((item) => String(item).trim())
            .filter(Boolean);
        }
      } catch (_) {
        // Continúa con separación por delimitadores
      }
    }

    return raw
      .split(/[;|,\n]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  function parsearBooleano(valor, defecto = false) {
    if (typeof valor === "boolean") return valor;
    if (typeof valor === "number") return valor !== 0;
    if (valor === null || valor === undefined) return defecto;
    const s = String(valor).trim().toLowerCase();
    if (!s) return defecto;
    if (["true", "1", "si", "sí", "yes", "activo", "activa", "leido", "leído"].includes(s)) {
      return true;
    }
    if (["false", "0", "no", "inactivo", "inactiva", "no leido", "no leído"].includes(s)) {
      return false;
    }
    return defecto;
  }

  function esUnidadBloqueada(unidad) {
    const u = String(unidad || "").trim().toLowerCase();
    return u === "unidad" || u === "unidades" || u === "und" || u === "unid";
  }

  function normalizarProducto(nombre) {
    const limpio = String(nombre || "").trim();
    if (!limpio) return "";
    if (limpio.toLowerCase() === "queso duro") return "Queso Duro";
    return limpio;
  }

  // --------------------------------------------------------------------------
  // 2. ESTADO GLOBAL (AppState) Y PERSISTENCIA
  // --------------------------------------------------------------------------
  global.AppState = global.AppState || {};
  const state = global.AppState;

  state.usuarios = Array.isArray(state.usuarios) ? state.usuarios : [];
  state.inventario = Array.isArray(state.inventario) ? state.inventario : [];
  state.proveedores = Array.isArray(state.proveedores) ? state.proveedores : [];
  state.clientes = Array.isArray(state.clientes) ? state.clientes : [];
  state.compras = Array.isArray(state.compras) ? state.compras : [];
  state.ventas = Array.isArray(state.ventas) ? state.ventas : [];
  state.abonos = Array.isArray(state.abonos) ? state.abonos : [];
  state.gastos = Array.isArray(state.gastos) ? state.gastos : [];
  state.mermas = Array.isArray(state.mermas) ? state.mermas : [];
  state.ofertasPedidos = Array.isArray(state.ofertasPedidos) ? state.ofertasPedidos : [];
  state.reclamos = Array.isArray(state.reclamos) ? state.reclamos : [];
  state.vehiculos = Array.isArray(state.vehiculos) ? state.vehiculos : [];
  state.incidentesVehiculos = Array.isArray(state.incidentesVehiculos)
    ? state.incidentesVehiculos
    : [];
  state.mensajes = Array.isArray(state.mensajes) ? state.mensajes : [];
  state.logAuditoria = Array.isArray(state.logAuditoria) ? state.logAuditoria : [];

  const saveState =
    typeof global.saveState === "function"
      ? global.saveState
      : function saveStateFallback() {
          try {
            global.localStorage?.setItem("LA_QUESERA_APP_STATE_V1", JSON.stringify(global.AppState));
          } catch (_) {
            // Ignora errores de almacenamiento
          }
        };

  // --------------------------------------------------------------------------
  // 3. RENDERIZADO DIRECTO HACIA LOS <tbody> DE CADA VISTA
  // --------------------------------------------------------------------------
  function pintarTbody(tbodyId, htmlFilas) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return false;
    tbody.innerHTML = htmlFilas;
    return true;
  }

  function renderMercanciaDOM() {
    const filas = (state.inventario || [])
      .map((item) => {
        const uCompra = Array.isArray(item.unidadesCompra)
          ? item.unidadesCompra.join(", ")
          : String(item.unidadesCompra || "");
        const uVenta = Array.isArray(item.unidadesVenta)
          ? item.unidadesVenta.join(", ")
          : String(item.unidadesVenta || "");
        const fracc = item.permiteDetallado ? "Detallado / Peso" : "Entero";
        return `
          <tr>
            <td><strong>${escaparHtml(item.nombre || "Producto")}</strong></td>
            <td>${escaparHtml(uCompra || "—")}</td>
            <td>${escaparHtml(uVenta || "—")}</td>
            <td>${escaparHtml(fracc)}</td>
            <td>${escaparHtml(item.id || "")}</td>
          </tr>
        `;
      })
      .join("");
    pintarTbody("mercancia-tbody", filas);
  }

  function renderProveedoresDOM() {
    const filas = (state.proveedores || [])
      .map((p) => {
        const prods = Array.isArray(p.productos) ? p.productos.join(", ") : String(p.productos || "");
        const coords =
          p.lat !== null && p.lat !== undefined && p.lng !== null && p.lng !== undefined
            ? `${p.lat}, ${p.lng}`
            : "—";
        return `
          <tr>
            <td><strong>${escaparHtml(p.nombreTienda || "Proveedor")}</strong></td>
            <td>${escaparHtml(p.telefono || "—")}</td>
            <td>${escaparHtml(prods || "—")}</td>
            <td>${escaparHtml(coords)}</td>
            <td>${escaparHtml(p.id || "")}</td>
          </tr>
        `;
      })
      .join("");
    pintarTbody("proveedores-tbody", filas);
  }

  function renderComprasDOM() {
    const filas = (state.compras || [])
      .map((c) => {
        return `
          <tr>
            <td>${escaparHtml(c.fecha || "")}</td>
            <td><strong>${escaparHtml(c.proveedorNombre || "Proveedor")}</strong></td>
            <td>${escaparHtml(c.producto || "")}</td>
            <td>${escaparHtml(`${formatearNumero(c.cantidad)} ${c.unidad || ""}`.trim())}</td>
            <td>${escaparHtml(`${formatearNumero(c.kgTotales)} kg`)}</td>
            <td>${escaparHtml(formatearUsd(c.totalUsd))}</td>
          </tr>
        `;
      })
      .join("");
    pintarTbody("compras-tbody", filas);
  }

  function calcularStockDeposito() {
    const mapa = new Map();

    (state.inventario || []).forEach((item) => {
      const prod = normalizarProducto(item.nombre);
      if (!prod) return;
      mapa.set(prod, { producto: prod, entradoKg: 0, vendidoKg: 0, mermaKg: 0, stockKg: 0 });
    });

    const asegurar = (prod) => {
      const nombre = normalizarProducto(prod) || "Queso Duro";
      if (!mapa.has(nombre)) {
        mapa.set(nombre, {
          producto: nombre,
          entradoKg: 0,
          vendidoKg: 0,
          mermaKg: 0,
          stockKg: 0
        });
      }
      return mapa.get(nombre);
    };

    (state.compras || []).forEach((c) => {
      const entry = asegurar(c.producto);
      entry.entradoKg += Number(c.kgTotales) || 0;
    });

    (state.ventas || []).forEach((v) => {
      const entry = asegurar(v.producto);
      const dev = Number(v.devolucionKg) || 0;
      entry.vendidoKg += Math.max(0, (Number(v.kilos) || 0) - dev);
    });

    (state.mermas || []).forEach((m) => {
      const entry = asegurar(m.variedad || m.producto);
      entry.mermaKg += Number(m.kg) || 0;
    });

    const resultado = [];
    mapa.forEach((val) => {
      val.stockKg = +(val.entradoKg - val.vendidoKg - val.mermaKg).toFixed(2);
      resultado.push(val);
    });
    return resultado;
  }

  function renderDepositoDOM() {
    const stock = calcularStockDeposito();
    const filas = stock
      .map((s) => {
        return `
          <tr>
            <td><strong>${escaparHtml(s.producto)}</strong></td>
            <td>${escaparHtml(`${formatearNumero(s.entradoKg)} kg`)}</td>
            <td>${escaparHtml(`${formatearNumero(s.vendidoKg)} kg`)}</td>
            <td>${escaparHtml(`${formatearNumero(s.mermaKg)} kg`)}</td>
            <td><strong>${escaparHtml(`${formatearNumero(s.stockKg)} kg`)}</strong></td>
          </tr>
        `;
      })
      .join("");
    pintarTbody("deposito-tbody", filas);
  }

  function renderClientesDOM() {
    const filas = (state.clientes || [])
      .map((cli) => {
        const prods = Array.isArray(cli.productos) ? cli.productos.join(", ") : String(cli.productos || "");
        return `
          <tr>
            <td><strong>${escaparHtml(cli.nombreApellidos || "Cliente")}</strong></td>
            <td>${escaparHtml(cli.cedula || "—")}</td>
            <td>${escaparHtml(cli.telefono || "—")}</td>
            <td>${escaparHtml(cli.ubicacion || "—")}</td>
            <td>${escaparHtml(prods || "—")}</td>
          </tr>
        `;
      })
      .join("");
    pintarTbody("clientes-tbody", filas);
  }

  function renderVentasDOM() {
    const filas = (state.ventas || [])
      .map((v) => {
        return `
          <tr>
            <td>${escaparHtml(v.fecha || "")}</td>
            <td><strong>${escaparHtml(v.clienteNombre || "Cliente")}</strong></td>
            <td>${escaparHtml(v.producto || "")}</td>
            <td>${escaparHtml(`${formatearNumero(v.kilos)} ${v.unidad || "kg"}`.trim())}</td>
            <td>${escaparHtml(formatearUsd(v.totalVentaNetoUsd))}</td>
            <td>${escaparHtml(formatearUsd(v.restaUsd))}</td>
          </tr>
        `;
      })
      .join("");
    pintarTbody("ventas-tbody", filas);
  }

  function renderGastosDOM() {
    const filas = (state.gastos || [])
      .map((g) => {
        return `
          <tr>
            <td>${escaparHtml(g.fecha || "")}</td>
            <td><strong>${escaparHtml(g.concepto || "Gasto")}</strong></td>
            <td>${escaparHtml(g.categoria || "—")}</td>
            <td>${escaparHtml(formatearUsd(g.montoUsd))}</td>
          </tr>
        `;
      })
      .join("");
    pintarTbody("gastos-tbody", filas);
  }

  function renderMapaComprasDOM() {
    const filas = (state.compras || [])
      .filter((c) => c.lat !== null && c.lat !== undefined && c.lng !== null && c.lng !== undefined)
      .map((c) => {
        return `
          <tr>
            <td>${escaparHtml(c.fecha || "")}</td>
            <td><strong>${escaparHtml(c.proveedorNombre || "Proveedor")}</strong></td>
            <td>${escaparHtml(c.ubicacion || `${c.lat}, ${c.lng}`)}</td>
            <td>${escaparHtml(formatearUsd(c.totalUsd))}</td>
          </tr>
        `;
      })
      .join("");
    pintarTbody("mapa-compras-tbody", filas);
  }

  function renderReclamosDOM() {
    const filas = (state.reclamos || [])
      .map((r) => {
        return `
          <tr>
            <td>${escaparHtml(r.fecha || "")}</td>
            <td><strong>${escaparHtml(r.clienteNombre || r.tipo || "Reclamo")}</strong></td>
            <td>${escaparHtml(r.motivo || "")}</td>
            <td>${escaparHtml(r.estado || "Abierto")}</td>
            <td>${escaparHtml(`${formatearNumero(r.kilosAfectados)} kg`)}</td>
            <td>${escaparHtml(formatearUsd(r.montoUsd))}</td>
          </tr>
        `;
      })
      .join("");
    pintarTbody("reclamos-tbody", filas);
  }

  function renderVehiculosDOM() {
    const filas = (state.vehiculos || [])
      .map((v) => {
        return `
          <tr>
            <td><strong>${escaparHtml(v.marcaModelo || "Vehículo")}</strong></td>
            <td>${escaparHtml(v.placa || "—")}</td>
            <td>${escaparHtml(v.aseguradora || "—")}</td>
            <td>${escaparHtml(v.vencimiento || "—")}</td>
            <td>${escaparHtml(`${formatearNumero(v.km)} km`)}</td>
            <td>${escaparHtml(v.mantenimiento || "—")}</td>
          </tr>
        `;
      })
      .join("");
    pintarTbody("vehiculos-tbody", filas);
  }

  function renderOfertasPedidosDOM() {
    const filas = (state.ofertasPedidos || [])
      .map((o) => {
        return `
          <tr>
            <td>${escaparHtml(o.fechaHora || "")}</td>
            <td>${escaparHtml(o.tipoSolicitud || "Solicitud")}</td>
            <td><strong>${escaparHtml(o.nombreUsuario || o.idUsuario || "Usuario")}</strong></td>
            <td>${escaparHtml(o.variedad || "")}</td>
            <td>${escaparHtml(`${formatearNumero(o.kilosSolicitados)} kg`)}</td>
            <td>${escaparHtml(formatearUsd(o.precioPropuestoUsd))}</td>
            <td>${escaparHtml(o.estado || "Pendiente")}</td>
          </tr>
        `;
      })
      .join("");
    pintarTbody("ofertas-pedidos-tbody", filas);
  }

  function renderLogAuditoriaDOM() {
    const filas = (state.logAuditoria || [])
      .map((l) => {
        const detalleStr =
          typeof l.detalle === "object" && l.detalle !== null
            ? JSON.stringify(l.detalle)
            : String(l.detalle ?? "");
        return `
          <tr>
            <td>${escaparHtml(l.fechaHora || "")}</td>
            <td>${escaparHtml(l.idUsuario || "")}</td>
            <td><strong>${escaparHtml(l.evento || "")}</strong></td>
            <td>${escaparHtml(detalleStr)}</td>
          </tr>
        `;
      })
      .join("");
    pintarTbody("log-auditoria-tbody", filas);
  }

  function invocarRenderGlobal(nombreFn) {
    if (typeof global[nombreFn] === "function") {
      try {
        global[nombreFn]();
      } catch (err) {
        console.warn(`[La Quesera] Error al ejecutar ${nombreFn}:`, err);
      }
    }
  }

  function renderVistasOperativas() {
    renderMercanciaDOM();
    renderProveedoresDOM();
    renderComprasDOM();
    renderDepositoDOM();
    renderClientesDOM();
    renderVentasDOM();
    renderGastosDOM();
    renderMapaComprasDOM();
    renderReclamosDOM();
    renderVehiculosDOM();
    renderOfertasPedidosDOM();
    renderLogAuditoriaDOM();

    invocarRenderGlobal("renderInventario");
    invocarRenderGlobal("renderDeposito");
    invocarRenderGlobal("renderProveedores");
    invocarRenderGlobal("renderClientes");
    invocarRenderGlobal("renderCompras");
    invocarRenderGlobal("renderVentas");
    invocarRenderGlobal("renderBalance");
    invocarRenderGlobal("renderReclamos");
    invocarRenderGlobal("renderOfertasPedidos");
    invocarRenderGlobal("renderVehiculos");
    invocarRenderGlobal("renderChat");
    invocarRenderGlobal("renderLogAuditoria");
    invocarRenderGlobal("renderMapa");
    invocarRenderGlobal("renderTodo");
  }

  // --------------------------------------------------------------------------
  // 4. CARGADORES POR HOJA DE GOOGLE SHEETS
  // --------------------------------------------------------------------------

  /**
   * Hoja: USUARIOS
   */
  global.cargarHojaUsuarios = function cargarHojaUsuarios(filasUsuarios, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasUsuarios) || filasUsuarios.length === 0) {
      if (!silenciar) {
        renderClientesDOM();
        renderProveedoresDOM();
      }
      return;
    }

    const cargados = [];
    filasUsuarios.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const id = String(row.id || row.id_usuario || "").trim();
      const nombre = String(row.nombre || row.nombreApellidos || row.nombre_usuario || "").trim();
      const rol = String(row.rol || row.rol_usuario || "").trim();
      const telefono = String(row.telefono || "").trim();
      const ubicacion = String(row.ubicacion || "").trim();

      if (!id && !nombre && !rol && !telefono && !ubicacion) return;

      cargados.push({
        id: id || uid(`usr-${idx}`),
        nombre,
        rol,
        telefono,
        ubicacion,
        activo: parsearBooleano(row.activo, true)
      });
    });

    if (cargados.length > 0) {
      state.usuarios = cargados;
      saveState();
    }

    if (!silenciar) {
      renderClientesDOM();
      renderProveedoresDOM();
    }
  };

  /**
   * Hoja: MERCANCÍA
   */
  global.cargarHojaMercancia = function cargarHojaMercancia(filasMercancia, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasMercancia) || filasMercancia.length === 0) {
      if (!silenciar) {
        renderMercanciaDOM();
        renderDepositoDOM();
      }
      return;
    }

    const cargados = [];
    filasMercancia.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const id = String(row.id || "").trim();
      const nombre = normalizarProducto(row.nombre || row.producto || "");
      if (!id && !nombre) return;

      const unidadesCompraRaw = parsearListaOJson(row.unidadesCompra);
      const unidadesVentaRaw = parsearListaOJson(row.unidadesVenta);

      const unidadesCompra = unidadesCompraRaw.filter((u) => !esUnidadBloqueada(u));
      const unidadesVenta = unidadesVentaRaw.filter((u) => !esUnidadBloqueada(u));

      const esQuesoDuro = nombre === "Queso Duro";
      const permiteDetallado = parsearBooleano(
        row.permiteDetallado,
        esQuesoDuro ? true : false
      );

      cargados.push({
        id: id || uid(`mrc-${idx}`),
        nombre: nombre || "Producto",
        unidadesCompra: unidadesCompra.length > 0 ? unidadesCompra : ["Saco", "Guacal", "Paño"],
        unidadesVenta: unidadesVenta.length > 0 ? unidadesVenta : ["Kg", "Paño", "Saco"],
        permiteDetallado,
        esQuesoDuro,
        actualizadoEn: String(row.actualizado_en || hoyISO()).trim()
      });
    });

    if (cargados.length > 0) {
      state.inventario = cargados;
      saveState();
    }

    if (!silenciar) {
      renderMercanciaDOM();
      renderDepositoDOM();
    }
  };

  /**
   * Hoja: PROVEEDORES
   */
  global.cargarHojaProveedores = function cargarHojaProveedores(filasProveedores, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasProveedores) || filasProveedores.length === 0) {
      if (!silenciar) {
        renderProveedoresDOM();
        renderMapaComprasDOM();
      }
      return;
    }

    const cargados = [];
    filasProveedores.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const id = String(row.id || "").trim();
      const nombreTienda = String(row.nombreTienda || row.nombre || "").trim();
      const telefono = String(row.telefono || "").trim();
      const productos = parsearListaOJson(row.productos).map(normalizarProducto).filter(Boolean);
      const lat = parsearDecimalComa(row.lat);
      const lng = parsearDecimalComa(row.lng);

      if (!id && !nombreTienda && !telefono && productos.length === 0 && lat === null && lng === null) {
        return;
      }

      cargados.push({
        id: id || uid(`prv-${idx}`),
        nombreTienda: nombreTienda || "Proveedor",
        telefono,
        productos,
        lat,
        lng,
        registradoEn: String(row.registrado_en || hoyISO()).trim()
      });
    });

    if (cargados.length > 0) {
      state.proveedores = cargados;
      saveState();
    }

    if (!silenciar) {
      renderProveedoresDOM();
      renderMapaComprasDOM();
    }
  };

  /**
   * Hoja: CLIENTES
   */
  global.cargarHojaClientes = function cargarHojaClientes(filasClientes, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasClientes) || filasClientes.length === 0) {
      if (!silenciar) {
        renderClientesDOM();
      }
      return;
    }

    const cargados = [];
    filasClientes.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const id = String(row.id || "").trim();
      const nombreApellidos = String(row.nombreApellidos || row.nombre || "").trim();
      const cedula = String(row.cedula || "").trim();
      const telefono = String(row.telefono || "").trim();
      const ubicacion = String(row.ubicacion || "").trim();
      const modalidadPedido = String(row.modalidadPedido || "").trim();
      const productos = parsearListaOJson(row.productos).map(normalizarProducto).filter(Boolean);
      const lat = parsearDecimalComa(row.lat);
      const lng = parsearDecimalComa(row.lng);

      if (
        !id &&
        !nombreApellidos &&
        !cedula &&
        !telefono &&
        !ubicacion &&
        productos.length === 0 &&
        lat === null &&
        lng === null
      ) {
        return;
      }

      cargados.push({
        id: id || uid(`cli-${idx}`),
        nombreApellidos: nombreApellidos || "Cliente",
        cedula,
        telefono,
        ubicacion,
        modalidadPedido,
        productos,
        lat,
        lng
      });
    });

    if (cargados.length > 0) {
      state.clientes = cargados;
      saveState();
    }

    if (!silenciar) {
      renderClientesDOM();
    }
  };

  /**
   * Hoja: COMPRAS
   */
  global.cargarHojaCompras = function cargarHojaCompras(filasCompras, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasCompras) || filasCompras.length === 0) {
      if (!silenciar) {
        renderComprasDOM();
        renderDepositoDOM();
        renderMapaComprasDOM();
      }
      return;
    }

    const cargadas = [];
    filasCompras.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const id = String(row.id || "").trim();
      const proveedorId = String(row.proveedorId || "").trim();
      const provMatch = state.proveedores.find((p) => String(p.id) === proveedorId);
      const proveedorNombre =
        String(row.proveedorNombre || "").trim() || provMatch?.nombreTienda || "Proveedor";

      const producto = normalizarProducto(row.producto || "") || "Queso Duro";
      const unidadRaw = String(row.unidad || "").trim();
      const unidad = esUnidadBloqueada(unidadRaw) ? "Saco" : unidadRaw || "Saco";

      const cantidad = parsearDecimalComa(row.cantidad) ?? 0;
      const kgPorPano = parsearDecimalComa(row.kgPorPano) ?? 0;
      const kgCalculado =
        parsearDecimalComa(row.kgTotales) ??
        (kgPorPano > 0 && cantidad > 0 ? cantidad * kgPorPano : cantidad);
      const kgTotales = kgCalculado ?? 0;

      const precioCompraUsd = parsearDecimalComa(row.precioCompraUsd) ?? 0;
      const totalCalculado =
        parsearDecimalComa(row.totalUsd) ??
        (precioCompraUsd > 0 && kgTotales > 0 ? kgTotales * precioCompraUsd : 0);
      const totalUsd = totalCalculado ?? 0;

      if (!id && !proveedorId && !row.producto && cantidad === 0 && totalUsd === 0) return;

      cargadas.push({
        id: id || uid(`cmp-${idx}`),
        time: String(row.time || "").trim(),
        fecha: String(row.fecha || hoyISO()).trim(),
        proveedorId: proveedorId || provMatch?.id || "",
        proveedorNombre,
        producto,
        unidad,
        cantidad,
        kgPorPano,
        kgTotales,
        precioCompraUsd,
        totalUsd,
        ubicacion: String(row.ubicacion || provMatch?.ubicacion || "").trim(),
        lat: parsearDecimalComa(row.lat) ?? provMatch?.lat ?? null,
        lng: parsearDecimalComa(row.lng) ?? provMatch?.lng ?? null
      });
    });

    if (cargadas.length > 0) {
      state.compras = cargadas;
      saveState();
    }

    if (!silenciar) {
      renderComprasDOM();
      renderDepositoDOM();
      renderMapaComprasDOM();
    }
  };

  /**
   * Hoja: VENTAS
   */
  global.cargarHojaVentas = function cargarHojaVentas(filasVentas, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasVentas) || filasVentas.length === 0) {
      if (!silenciar) {
        renderVentasDOM();
        renderDepositoDOM();
      }
      return;
    }

    const cargadas = [];
    const mermasPorDevolucion = [];

    filasVentas.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const id = String(row.id || "").trim();
      const clienteId = String(row.clienteId || "").trim();
      const cliMatch = state.clientes.find((c) => String(c.id) === clienteId);
      const clienteNombre =
        String(row.clienteNombre || "").trim() || cliMatch?.nombreApellidos || "Cliente";

      const producto = normalizarProducto(row.producto || "") || "Queso Duro";
      const idProducto = String(row.idProducto || "").trim();
      const unidadRaw = String(row.unidad || "").trim();
      const unidad = esUnidadBloqueada(unidadRaw) ? "Kg" : unidadRaw || "Kg";

      const kilos = parsearDecimalComa(row.kilos ?? row.kg) ?? 0;
      const precioVentaUsd = parsearDecimalComa(row.precioVentaUsd) ?? 0;
      const devolucionKg = parsearDecimalComa(row.devolucionKg) ?? 0;
      const kilosNetos = Math.max(0, kilos - devolucionKg);

      const totalNetoCalculado =
        parsearDecimalComa(row.totalVentaNetoUsd) ??
        (precioVentaUsd > 0 ? kilosNetos * precioVentaUsd : 0);
      const totalVentaNetoUsd = Math.max(0, totalNetoCalculado ?? 0);

      const abonoInicialUsd = Math.max(0, parsearDecimalComa(row.abonoInicialUsd) ?? 0);
      const restaCalculada =
        parsearDecimalComa(row.restaUsd) ?? Math.max(0, totalVentaNetoUsd - abonoInicialUsd);
      const restaUsd = Math.max(0, restaCalculada ?? 0);
      const devolucionNota = String(row.devolucionNota || "").trim();

      if (!id && !clienteId && !row.producto && kilos === 0 && totalVentaNetoUsd === 0) return;

      const ventaIdFinal = id || uid(`vta-${idx}`);
      const fechaVenta = String(row.fecha || hoyISO()).trim();

      cargadas.push({
        id: ventaIdFinal,
        time: String(row.time || "").trim(),
        fecha: fechaVenta,
        clienteId: clienteId || cliMatch?.id || "",
        clienteNombre,
        producto,
        idProducto,
        unidad,
        kilos,
        precioVentaUsd,
        totalVentaNetoUsd,
        abonoInicialUsd,
        abonoUsd: abonoInicialUsd,
        restaUsd,
        devolucionKg,
        devolucionNota,
        lat: parsearDecimalComa(row.lat) ?? cliMatch?.lat ?? null,
        lng: parsearDecimalComa(row.lng) ?? cliMatch?.lng ?? null
      });

      if (devolucionKg > 0) {
        mermasPorDevolucion.push({
          id: `dev-vta-${ventaIdFinal}`,
          fecha: fechaVenta,
          fechaHora: fechaVenta,
          producto,
          variedad: producto,
          kg: devolucionKg,
          motivo: devolucionNota || `Devolución en venta ${ventaIdFinal}`,
          referenciaId: ventaIdFinal,
          costoEstimadoUsd: +(devolucionKg * precioVentaUsd).toFixed(2),
          notas: devolucionNota
        });
      }
    });

    if (cargadas.length > 0) {
      state.ventas = cargadas;

      if (mermasPorDevolucion.length > 0) {
        const existentes = Array.isArray(state.mermas) ? state.mermas : [];
        const idsExistentes = new Set(existentes.map((m) => String(m.id)));
        const nuevas = mermasPorDevolucion.filter((m) => !idsExistentes.has(String(m.id)));
        if (nuevas.length > 0) {
          state.mermas = [...existentes, ...nuevas];
        }
      }

      saveState();
    }

    if (!silenciar) {
      renderVentasDOM();
      renderDepositoDOM();
    }
  };

  /**
   * Hoja: ABONOS
   */
  global.cargarHojaAbonos = function cargarHojaAbonos(filasAbonos, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasAbonos) || filasAbonos.length === 0) {
      if (!silenciar) {
        renderVentasDOM();
      }
      return;
    }

    const abonosCargados = [];
    const netosPorVenta = new Map();

    filasAbonos.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const id = String(row.id || "").trim();
      const ventaId = String(row.ventaId || "").trim();
      const clienteId = String(row.clienteId || "").trim();
      const montoUsd = parsearDecimalComa(row.montoUsd ?? row.monto) ?? 0;
      const tipoMovimiento = String(row.tipoMovimiento || "Abono").trim();

      if (!id && !ventaId && !clienteId && montoUsd === 0) return;

      const ventaMatch = state.ventas.find((v) => String(v.id) === ventaId);
      const cliMatch = state.clientes.find(
        (c) => String(c.id) === (clienteId || ventaMatch?.clienteId || "")
      );
      const clienteNombre =
        String(row.clienteNombre || "").trim() ||
        ventaMatch?.clienteNombre ||
        cliMatch?.nombreApellidos ||
        "Cliente general";

      const esReversion =
        tipoMovimiento.toLowerCase().includes("anul") ||
        tipoMovimiento.toLowerCase().includes("rev") ||
        tipoMovimiento.toLowerCase().includes("dev");

      const efectoNeto = esReversion ? -Math.abs(montoUsd) : Math.abs(montoUsd);

      abonosCargados.push({
        id: id || uid(`abn-${idx}`),
        fecha: String(row.fecha || hoyISO()).trim(),
        ventaId,
        clienteId: clienteId || ventaMatch?.clienteId || "",
        clienteNombre,
        montoUsd,
        tipoMovimiento
      });

      if (ventaId) {
        netosPorVenta.set(ventaId, (netosPorVenta.get(ventaId) || 0) + efectoNeto);
      }
    });

    if (abonosCargados.length > 0) {
      state.abonos = abonosCargados;

      if (Array.isArray(state.ventas) && state.ventas.length > 0) {
        state.ventas = state.ventas.map((v) => {
          const totalVenta = Number(v.totalVentaNetoUsd) || 0;
          const abonoInicial = Number(v.abonoInicialUsd ?? v.abonoUsd) || 0;
          const deltaAbonos = netosPorVenta.get(String(v.id)) || 0;
          const abonoTotal = Math.max(0, abonoInicial + deltaAbonos);
          return {
            ...v,
            abonoInicialUsd: abonoInicial,
            abonoUsd: abonoTotal,
            restaUsd: Math.max(0, +(totalVenta - abonoTotal).toFixed(2))
          };
        });
      }

      saveState();
    }

    if (!silenciar) {
      renderVentasDOM();
    }
  };

  /**
   * Hoja: GASTOS
   */
  global.cargarHojaGastos = function cargarHojaGastos(filasGastos, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasGastos) || filasGastos.length === 0) {
      if (!silenciar) {
        renderGastosDOM();
      }
      return;
    }

    const cargados = [];
    filasGastos.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const id = String(row.id || "").trim();
      const conceptoBase = String(row.concepto || "").trim();
      const categoria = String(row.categoria || "").trim();
      const montoUsd = parsearDecimalComa(row.montoUsd ?? row.monto) ?? 0;

      if (!id && !conceptoBase && !categoria && montoUsd === 0) return;

      const concepto =
        conceptoBase && categoria && !conceptoBase.toLowerCase().includes(categoria.toLowerCase())
          ? `${conceptoBase} (${categoria})`
          : conceptoBase || categoria || "Gasto operativo";

      cargados.push({
        id: id || uid(`gst-${idx}`),
        fecha: String(row.fecha || hoyISO()).trim(),
        concepto,
        conceptoBase: conceptoBase || categoria || "Gasto operativo",
        categoria,
        montoUsd
      });
    });

    if (cargados.length > 0) {
      state.gastos = cargados;
      saveState();
    }

    if (!silenciar) {
      renderGastosDOM();
    }
  };

  /**
   * Hoja: MERMAS
   */
  global.cargarHojaMermas = function cargarHojaMermas(filasMermas, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasMermas) || filasMermas.length === 0) {
      if (!silenciar) {
        renderDepositoDOM();
      }
      return;
    }

    const cargadas = [];
    filasMermas.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const id = String(row.id_merma || row.id || "").trim();
      const variedad = normalizarProducto(row.variedad || row.producto || "");
      const kg = parsearDecimalComa(row.kilos_merma ?? row.kg) ?? 0;
      const costoEstimadoUsd = parsearDecimalComa(row.costo_estimado_usd ?? row.montoUsd) ?? 0;
      const motivo = String(row.motivo || "").trim();
      const notas = String(row.notas || "").trim();
      const fechaHora = String(row.fecha_hora || row.fecha || hoyISO()).trim();

      if (!id && !variedad && kg === 0 && costoEstimadoUsd === 0 && !motivo && !notas) return;

      cargadas.push({
        id: id || uid(`mrm-${idx}`),
        fechaHora,
        fecha: fechaHora.slice(0, 10),
        producto: variedad || "Queso Duro",
        variedad: variedad || "Queso Duro",
        kg,
        motivo: motivo || notas || "Merma registrada",
        referenciaId: String(row.id_referencia || "").trim(),
        costoEstimadoUsd,
        notas,
        creadoPor: String(row.creado_por || "").trim()
      });
    });

    if (cargadas.length > 0) {
      const existentes = Array.isArray(state.mermas) ? state.mermas : [];
      const derivadasPrevias = existentes.filter((m) => {
        const mid = String(m.id || "");
        return mid.startsWith("merma-") || mid.startsWith("dev-vta-");
      });
      const idsCargados = new Set(cargadas.map((m) => String(m.id)));
      const derivadasSinDuplicar = derivadasPrevias.filter(
        (m) => !idsCargados.has(String(m.id))
      );

      state.mermas = [...cargadas, ...derivadasSinDuplicar];
      saveState();
    }

    if (!silenciar) {
      renderDepositoDOM();
    }
  };

  /**
   * Hoja: OFERTAS_PEDIDOS
   */
  global.cargarHojaOfertasPedidos = function cargarHojaOfertasPedidos(
    filasOfertasPedidos,
    opciones = {}
  ) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasOfertasPedidos) || filasOfertasPedidos.length === 0) {
      if (!silenciar) renderOfertasPedidosDOM();
      return;
    }

    const cargadas = [];
    filasOfertasPedidos.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const idSolicitud = String(row.id_solicitud || row.id || "").trim();
      const tipoSolicitud = String(row.tipo_solicitud || "").trim();
      const idUsuario = String(row.id_usuario || "").trim();
      const nombreUsuario = String(row.nombre_usuario || "").trim();
      const rolUsuario = String(row.rol_usuario || "").trim();
      const variedad = normalizarProducto(row.variedad || "");
      const kilosSolicitados = parsearDecimalComa(row.kilos_solicitados) ?? 0;
      const precioPropuestoUsd = parsearDecimalComa(row.precio_propuesto_usd) ?? 0;
      const estado = String(row.estado || "Pendiente").trim();
      const respuestaMediador = String(row.respuesta_mediador || "").trim();
      const fechaRespuesta = String(row.fecha_respuesta || "").trim();

      if (
        !idSolicitud &&
        !tipoSolicitud &&
        !idUsuario &&
        !nombreUsuario &&
        !variedad &&
        kilosSolicitados === 0 &&
        precioPropuestoUsd === 0
      ) {
        return;
      }

      cargadas.push({
        id: idSolicitud || uid(`ofp-${idx}`),
        idSolicitud: idSolicitud || uid(`ofp-${idx}`),
        fechaHora: String(row.fecha_hora || hoyISO()).trim(),
        tipoSolicitud,
        idUsuario,
        nombreUsuario,
        rolUsuario,
        variedad,
        kilosSolicitados,
        precioPropuestoUsd,
        totalEstimadoUsd: +(kilosSolicitados * precioPropuestoUsd).toFixed(2),
        estado,
        respuestaMediador,
        fechaRespuesta
      });
    });

    if (cargadas.length > 0) {
      state.ofertasPedidos = cargadas;
      saveState();
    }

    if (!silenciar) renderOfertasPedidosDOM();
  };

  function integrarReclamosEnEstado(nuevosReclamos, ajustesMerma) {
    const mapaActual = new Map(
      (Array.isArray(state.reclamos) ? state.reclamos : []).map((r) => [String(r.id), r])
    );

    nuevosReclamos.forEach((item) => {
      const clave = String(item.id);
      const previo = mapaActual.get(clave);
      mapaActual.set(clave, previo ? { ...previo, ...item } : item);
    });

    state.reclamos = Array.from(mapaActual.values());

    if (Array.isArray(ajustesMerma) && ajustesMerma.length > 0) {
      const mermasActuales = Array.isArray(state.mermas) ? state.mermas : [];
      const idsMerma = new Set(mermasActuales.map((m) => String(m.id)));
      const nuevasMermas = ajustesMerma.filter((m) => !idsMerma.has(String(m.id)));
      if (nuevasMermas.length > 0) {
        state.mermas = [...mermasActuales, ...nuevasMermas];
      }
    }
  }

  /**
   * Hoja: RECLAMOS
   */
  global.cargarHojaReclamos = function cargarHojaReclamos(filasReclamos, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasReclamos) || filasReclamos.length === 0) {
      if (!silenciar) {
        renderReclamosDOM();
        renderDepositoDOM();
      }
      return;
    }

    const cargados = [];
    const ajustesMerma = [];

    filasReclamos.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const id = String(row.id || "").trim();
      const motivo = String(row.motivo || "").trim();
      const referenciaId = String(row.referenciaId || "").trim();
      const kilosAfectados = parsearDecimalComa(row.kilosAfectados) ?? 0;
      const montoUsd = parsearDecimalComa(row.montoUsd) ?? 0;

      if (!id && !motivo && !referenciaId && kilosAfectados === 0 && montoUsd === 0) return;

      const refVenta = state.ventas.find((v) => String(v.id) === referenciaId);
      const refCompra = state.compras.find((c) => String(c.id) === referenciaId);
      const productoRef = normalizarProducto(refVenta?.producto || refCompra?.producto || "");
      const fecha = String(row.fecha || hoyISO()).trim();
      const reclamoId = id || uid(`rcl-${idx}`);

      cargados.push({
        id: reclamoId,
        fecha,
        tipo: String(row.tipo || "Reclamo").trim(),
        referenciaId,
        motivo: motivo || "Reclamo registrado",
        kilosAfectados,
        montoUsd,
        estado: "Registrado"
      });

      if (kilosAfectados > 0 && productoRef) {
        ajustesMerma.push({
          id: `merma-${reclamoId}`,
          fecha,
          fechaHora: fecha,
          producto: productoRef,
          variedad: productoRef,
          kg: kilosAfectados,
          motivo: motivo || `Ajuste por reclamo ${reclamoId}`,
          referenciaId: reclamoId
        });
      }
    });

    if (cargados.length > 0) {
      integrarReclamosEnEstado(cargados, ajustesMerma);
      saveState();
    }

    if (!silenciar) {
      renderReclamosDOM();
      renderDepositoDOM();
    }
  };

  /**
   * Hoja: QUEJAS_RECLAMOS
   */
  global.cargarHojaQuejasReclamos = function cargarHojaQuejasReclamos(filasQuejas, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasQuejas) || filasQuejas.length === 0) {
      if (!silenciar) {
        renderReclamosDOM();
        renderDepositoDOM();
      }
      return;
    }

    const cargados = [];
    const ajustesMerma = [];

    filasQuejas.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const idReclamo = String(row.id_reclamo || row.id || "").trim();
      const motivo = String(row.motivo || "").trim();
      const descripcion = String(row.descripcion || "").trim();
      const idReferenciaOp = String(row.id_referencia_op || "").trim();
      const idOrdenDespacho = String(row.id_orden_despacho || "").trim();
      const referenciaId = idReferenciaOp || idOrdenDespacho;
      const ajusteUsd = parsearDecimalComa(row.ajuste_usd ?? row.montoUsd) ?? 0;
      const ajusteKg = parsearDecimalComa(row.ajuste_kg ?? row.kilosAfectados) ?? 0;
      const estado = String(row.estado || "Abierto").trim();

      if (
        !idReclamo &&
        !motivo &&
        !descripcion &&
        !referenciaId &&
        ajusteUsd === 0 &&
        ajusteKg === 0
      ) {
        return;
      }

      const idUsuario = String(row.id_usuario || "").trim();
      const usuarioMatch =
        state.clientes.find((c) => String(c.id) === idUsuario) ||
        state.proveedores.find((p) => String(p.id) === idUsuario) ||
        null;

      const nombreUsuario =
        String(row.nombre_usuario || "").trim() ||
        usuarioMatch?.nombreApellidos ||
        usuarioMatch?.nombreTienda ||
        idUsuario ||
        "Usuario";

      const refObj =
        state.ventas.find((v) => String(v.id) === referenciaId) ||
        state.compras.find((c) => String(c.id) === referenciaId) ||
        null;

      const fecha = String(row.fecha_registro || row.fecha || hoyISO()).trim();
      const motivoFinal = motivo || descripcion || "Reclamo registrado";

      const item = {
        id: idReclamo || uid(`qrec-${idx}`),
        fecha,
        tipo: String(row.tipo_actor || "Queja / Reclamo").trim(),
        tipoActor: String(row.tipo_actor || "").trim(),
        idUsuario,
        clienteNombre: nombreUsuario,
        nombreUsuario,
        referenciaId,
        idReferenciaOp,
        idOrdenDespacho,
        motivo: motivoFinal,
        severidad: String(row.severidad || "").trim(),
        descripcion,
        estado,
        resolucion: String(row.resolucion || "").trim(),
        montoUsd: ajusteUsd,
        ajusteUsd,
        kilosAfectados: ajusteKg,
        ajusteKg,
        fechaCierre: String(row.fecha_cierre || "").trim(),
        creadoPor: String(row.creado_por || "").trim()
      };

      cargados.push(item);

      if (ajusteKg > 0 && refObj?.producto) {
        ajustesMerma.push({
          id: `merma-${item.id}`,
          fecha,
          fechaHora: fecha,
          producto: normalizarProducto(refObj.producto),
          variedad: normalizarProducto(refObj.producto),
          kg: ajusteKg,
          motivo: motivoFinal,
          referenciaId: item.id
        });
      }
    });

    if (cargados.length > 0) {
      integrarReclamosEnEstado(cargados, ajustesMerma);
      saveState();
    }

    if (!silenciar) {
      renderReclamosDOM();
      renderDepositoDOM();
    }
  };

  /**
   * Hoja: VEHICULOS
   */
  global.cargarHojaVehiculos = function cargarHojaVehiculos(filasVehiculos, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasVehiculos) || filasVehiculos.length === 0) {
      if (!silenciar) renderVehiculosDOM();
      return;
    }

    const cargados = [];
    filasVehiculos.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const id = String(row.id || "").trim();
      const placa = String(row.placa || "").trim();
      const marcaModelo = String(row.marcaModelo || row.modelo || "").trim();
      const aseguradora = String(row.aseguradora || "").trim();
      const poliza = String(row.poliza || "").trim();
      const cobertura = String(row.cobertura || "").trim();
      const vencimiento = String(row.vencimiento || "").trim();
      const km = parsearDecimalComa(row.km) ?? 0;
      const mantenimiento = String(row.mantenimiento || "").trim();

      if (
        !id &&
        !placa &&
        !marcaModelo &&
        !aseguradora &&
        !poliza &&
        !cobertura &&
        !vencimiento &&
        km === 0 &&
        !mantenimiento
      ) {
        return;
      }

      cargados.push({
        id: id || uid(`veh-${idx}`),
        placa,
        marcaModelo: marcaModelo || "Vehículo",
        aseguradora,
        poliza,
        cobertura,
        vencimiento,
        km,
        mantenimiento
      });
    });

    if (cargados.length > 0) {
      state.vehiculos = cargados;
      saveState();
    }

    if (!silenciar) renderVehiculosDOM();
  };

  /**
   * Hoja: INCIDENTES_VEHICULOS
   */
  global.cargarHojaIncidentesVehiculos = function cargarHojaIncidentesVehiculos(
    filasIncidentes,
    opciones = {}
  ) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasIncidentes) || filasIncidentes.length === 0) {
      if (!silenciar) renderVehiculosDOM();
      return;
    }

    const cargados = [];
    filasIncidentes.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const idIncidente = String(row.id_incidente || row.id || "").trim();
      const idVehiculo = String(row.id_vehiculo || "").trim();
      const aliasVehiculo = String(row.alias_vehiculo || "").trim();
      const tipoIncidente = String(row.tipo_incidente || "").trim();
      const sistema = String(row.sistema || "").trim();
      const descripcion = String(row.descripcion || "").trim();
      const estado = String(row.estado || "Abierto").trim();
      const proximoRecordatorio = String(row.proximo_recordatorio_opcional || "").trim();
      const idGastoVinculado = String(row.id_gasto_vinculado || "").trim();
      const notas = String(row.notas || "").trim();
      const creadoPor = String(row.creado_por || "").trim();

      if (
        !idIncidente &&
        !idVehiculo &&
        !aliasVehiculo &&
        !tipoIncidente &&
        !sistema &&
        !descripcion
      ) {
        return;
      }

      cargados.push({
        id: idIncidente || uid(`inc-${idx}`),
        idIncidente: idIncidente || uid(`inc-${idx}`),
        fechaIncidente: String(row.fecha_incidente || hoyISO()).trim(),
        idVehiculo,
        aliasVehiculo,
        tipoIncidente: tipoIncidente || "Incidente",
        sistema,
        descripcion,
        estado,
        proximoRecordatorio,
        idGastoVinculado,
        notas,
        creadoPor
      });
    });

    if (cargados.length > 0) {
      state.incidentesVehiculos = cargados;

      if (Array.isArray(state.vehiculos) && state.vehiculos.length > 0) {
        state.vehiculos = state.vehiculos.map((v) => {
          const matchPorId = cargados.find(
            (inc) => inc.idVehiculo && String(v.id) === inc.idVehiculo
          );
          const matchPorAlias =
            !matchPorId &&
            cargados.find(
              (inc) =>
                inc.aliasVehiculo &&
                String(v.marcaModelo || "").toLowerCase().includes(inc.aliasVehiculo.toLowerCase())
            );
          const match = matchPorId || matchPorAlias;
          if (!match) return v;

          const resumenInc = [
            match.tipoIncidente,
            match.sistema,
            match.descripcion || match.estado
          ]
            .filter(Boolean)
            .join(" · ");

          return {
            ...v,
            mantenimiento: resumenInc || v.mantenimiento || ""
          };
        });
      }

      saveState();
    }

    if (!silenciar) renderVehiculosDOM();
  };

  function integrarMensajesEnEstado(nuevosMensajes) {
    const mapaMensajes = new Map(
      (Array.isArray(state.mensajes) ? state.mensajes : []).map((m) => [String(m.id), m])
    );

    nuevosMensajes.forEach((msg) => {
      const clave = String(msg.id);
      const previo = mapaMensajes.get(clave);
      mapaMensajes.set(clave, previo ? { ...previo, ...msg } : msg);
    });

    state.mensajes = Array.from(mapaMensajes.values());
  }

  /**
   * Hoja: MENSAJES
   */
  global.cargarHojaMensajes = function cargarHojaMensajes(filasMensajes, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasMensajes) || filasMensajes.length === 0) {
      if (!silenciar) invocarRenderGlobal("renderChat");
      return;
    }

    const miId = String(global.CONFIG?.MEDIDOR_ID || "USR-0002").trim().toLowerCase();
    const cargados = [];

    filasMensajes.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const id = String(row.id || row.id_mensaje || "").trim();
      const texto = String(row.texto || row.mensaje || "").trim();
      if (!id && !texto) return;

      const remitenteId = String(row.remitenteId || row.id_remitente || "").trim();
      const destinatarioId = String(row.destinatarioId || row.id_destinatario || "").trim();
      const fechaHora = String(row.fechaHora || row.fecha_hora || "").trim();
      const contactoMatch =
        state.clientes.find((c) => String(c.id) === destinatarioId) ||
        state.proveedores.find((p) => String(p.id) === destinatarioId) ||
        null;

      const destinatarioNombre =
        String(row.destinatarioNombre || "").trim() ||
        contactoMatch?.nombreApellidos ||
        contactoMatch?.nombreTienda ||
        "";

      const esPropio =
        Boolean(remitenteId) &&
        (remitenteId.toLowerCase() === miId || remitenteId.toLowerCase().startsWith("usr-0002"));

      cargados.push({
        id: id || uid(`msg-${idx}`),
        fechaHora,
        hora: fechaHora,
        remitenteId,
        destinatarioId,
        destinatarioNombre,
        texto,
        propio: esPropio
      });
    });

    if (cargados.length > 0) {
      integrarMensajesEnEstado(cargados);
      saveState();
    }

    if (!silenciar) invocarRenderGlobal("renderChat");
  };

  /**
   * Hoja: CHAT_MENSAJES
   */
  global.cargarHojaChatMensajes = function cargarHojaChatMensajes(filasChat, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasChat) || filasChat.length === 0) {
      if (!silenciar) invocarRenderGlobal("renderChat");
      return;
    }

    const cargados = [];
    const miId = String(global.CONFIG?.MEDIDOR_ID || "USR-0002").trim().toLowerCase();

    filasChat.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const idMensaje = String(row.id_mensaje || row.id || "").trim();
      const textoRaw = String(row.mensaje || row.texto || "").trim();
      const adjuntoUrl = String(row.adjunto_url || "").trim();

      if (!idMensaje && !textoRaw && !adjuntoUrl) return;

      const remitenteId = String(row.id_remitente || row.remitenteId || "").trim();
      const destinatarioId = String(row.id_destinatario || row.destinatarioId || "").trim();
      const fechaHora = String(row.fecha_hora || row.fechaHora || "").trim();
      const leido = parsearBooleano(row.leido, false);

      const esPropio =
        Boolean(remitenteId) &&
        (remitenteId.toLowerCase() === miId || remitenteId.toLowerCase().startsWith("usr-0002"));

      const contactoMatch =
        state.clientes.find((c) => String(c.id) === destinatarioId) ||
        state.proveedores.find((p) => String(p.id) === destinatarioId) ||
        null;

      const destinatarioNombre =
        String(row.destinatarioNombre || "").trim() ||
        contactoMatch?.nombreApellidos ||
        contactoMatch?.nombreTienda ||
        "";

      let textoFinal = textoRaw;
      if (!esPropio && destinatarioNombre && textoRaw && !textoRaw.startsWith("<")) {
        textoFinal = `<strong>${escaparHtml(destinatarioNombre)}:</strong> ${escaparHtml(textoRaw)}`;
      }
      if (adjuntoUrl) {
        const enlace = `<a href="${escaparHtml(adjuntoUrl)}" target="_blank" rel="noopener noreferrer">Ver adjunto</a>`;
        textoFinal = textoFinal ? `${textoFinal} · ${enlace}` : enlace;
      }

      cargados.push({
        id: idMensaje || uid(`chat-${idx}`),
        fechaHora,
        hora: fechaHora,
        remitenteId,
        destinatarioId,
        destinatarioNombre,
        texto: textoFinal,
        adjuntoUrl,
        leido,
        propio: esPropio
      });
    });

    if (cargados.length > 0) {
      integrarMensajesEnEstado(cargados);
      saveState();
    }

    if (!silenciar) invocarRenderGlobal("renderChat");
  };

  /**
   * Hoja: LOG_AUDITORIA
   */
  global.cargarHojaLogAuditoria = function cargarHojaLogAuditoria(filasLog, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasLog) || filasLog.length === 0) {
      if (!silenciar) renderLogAuditoriaDOM();
      return;
    }

    const cargados = [];
    filasLog.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const idLog = String(row.id_log || row.id || "").trim();
      const fechaHora = String(row.fecha_hora || row.fecha || "").trim();
      const idUsuario = String(row.id_usuario || "").trim();
      const evento = String(row.evento || "").trim();
      const detalleRaw = row.detalle;

      if (!idLog && !fechaHora && !idUsuario && !evento && !detalleRaw) return;

      let detalleParseado = detalleRaw;
      if (typeof detalleRaw === "string") {
        const txt = detalleRaw.trim();
        if ((txt.startsWith("{") && txt.endsWith("}")) || (txt.startsWith("[") && txt.endsWith("]"))) {
          try {
            detalleParseado = JSON.parse(txt);
          } catch (_) {
            detalleParseado = txt;
          }
        } else {
          detalleParseado = txt;
        }
      }

      cargados.push({
        id: idLog || uid(`log-${idx}`),
        idLog: idLog || uid(`log-${idx}`),
        fechaHora,
        idUsuario,
        evento: evento || "EVENTO",
        detalle: detalleParseado
      });
    });

    if (cargados.length > 0) {
      state.logAuditoria = cargados;
      saveState();
    }

    if (!silenciar) renderLogAuditoriaDOM();
  };

  global.registrarLogAuditoria = function registrarLogAuditoria(evento, detalle = "") {
    if (!Array.isArray(state.logAuditoria)) {
      state.logAuditoria = [];
    }
    const idUsuario = String(global.CONFIG?.MEDIDOR_ID || "USR-0002").trim();
    const idEntrada = uid("log");
    const entrada = {
      id: idEntrada,
      idLog: idEntrada,
      fechaHora: ahoraISO(),
      idUsuario,
      evento: String(evento || "ACCION").trim(),
      detalle
    };
    state.logAuditoria.unshift(entrada);
    saveState();
    renderLogAuditoriaDOM();
    return entrada;
  };

  // --------------------------------------------------------------------------
  // 5. ORQUESTACIÓN CENTRAL: aplicarEstadoDesdeSheets Y sincronizarDesdeSheets
  // --------------------------------------------------------------------------
  function extraerFilas(payload, clavesPosibles) {
    if (!payload || typeof payload !== "object") return null;
    for (const clave of clavesPosibles) {
      if (Array.isArray(payload[clave])) return payload[clave];
      if (payload.hojas && Array.isArray(payload.hojas[clave])) return payload.hojas[clave];
      if (payload.data && Array.isArray(payload.data[clave])) return payload.data[clave];
    }
    return null;
  }

  global.aplicarEstadoDesdeSheets = function aplicarEstadoDesdeSheets(payload) {
    if (!payload || typeof payload !== "object") {
      renderVistasOperativas();
      return state;
    }

    const optsSilenciosas = { silencioso: true };

    const filasUsuarios = extraerFilas(payload, ["USUARIOS", "usuarios"]);
    const filasMercancia = extraerFilas(payload, ["MERCANCÍA", "MERCANCIA", "mercancia", "inventario"]);
    const filasProveedores = extraerFilas(payload, ["PROVEEDORES", "proveedores"]);
    const filasClientes = extraerFilas(payload, ["CLIENTES", "clientes"]);
    const filasVehiculos = extraerFilas(payload, ["VEHICULOS", "vehiculos"]);

    const filasCompras = extraerFilas(payload, ["COMPRAS", "compras"]);
    const filasVentas = extraerFilas(payload, ["VENTAS", "ventas"]);
    const filasAbonos = extraerFilas(payload, ["ABONOS", "abonos"]);
    const filasGastos = extraerFilas(payload, ["GASTOS", "gastos"]);
    const filasMermas = extraerFilas(payload, ["MERMAS", "mermas"]);
    const filasOfertasPedidos = extraerFilas(payload, [
      "OFERTAS_PEDIDOS",
      "ofertasPedidos",
      "ofertas_pedidos"
    ]);
    const filasReclamos = extraerFilas(payload, ["RECLAMOS", "reclamos"]);
    const filasQuejasReclamos = extraerFilas(payload, [
      "QUEJAS_RECLAMOS",
      "quejasReclamos",
      "quejas_reclamos"
    ]);
    const filasIncidentesVehiculos = extraerFilas(payload, [
      "INCIDENTES_VEHICULOS",
      "incidentesVehiculos",
      "incidentes_vehiculos"
    ]);

    const filasMensajes = extraerFilas(payload, ["MENSAJES", "mensajes"]);
    const filasChatMensajes = extraerFilas(payload, [
      "CHAT_MENSAJES",
      "chatMensajes",
      "chat_mensajes"
    ]);
    const filasLogAuditoria = extraerFilas(payload, [
      "LOG_AUDITORIA",
      "logAuditoria",
      "log_auditoria"
    ]);

    if (filasUsuarios) global.cargarHojaUsuarios(filasUsuarios, optsSilenciosas);
    if (filasMercancia) global.cargarHojaMercancia(filasMercancia, optsSilenciosas);
    if (filasProveedores) global.cargarHojaProveedores(filasProveedores, optsSilenciosas);
    if (filasClientes) global.cargarHojaClientes(filasClientes, optsSilenciosas);
    if (filasVehiculos) global.cargarHojaVehiculos(filasVehiculos, optsSilenciosas);

    if (filasCompras) global.cargarHojaCompras(filasCompras, optsSilenciosas);
    if (filasVentas) global.cargarHojaVentas(filasVentas, optsSilenciosas);
    if (filasAbonos) global.cargarHojaAbonos(filasAbonos, optsSilenciosas);
    if (filasGastos) global.cargarHojaGastos(filasGastos, optsSilenciosas);
    if (filasMermas) global.cargarHojaMermas(filasMermas, optsSilenciosas);
    if (filasOfertasPedidos) global.cargarHojaOfertasPedidos(filasOfertasPedidos, optsSilenciosas);
    if (filasReclamos) global.cargarHojaReclamos(filasReclamos, optsSilenciosas);
    if (filasQuejasReclamos) {
      global.cargarHojaQuejasReclamos(filasQuejasReclamos, optsSilenciosas);
    }
    if (filasIncidentesVehiculos) {
      global.cargarHojaIncidentesVehiculos(filasIncidentesVehiculos, optsSilenciosas);
    }

    if (filasMensajes) global.cargarHojaMensajes(filasMensajes, optsSilenciosas);
    if (filasChatMensajes) global.cargarHojaChatMensajes(filasChatMensajes, optsSilenciosas);
    if (filasLogAuditoria) global.cargarHojaLogAuditoria(filasLogAuditoria, optsSilenciosas);

    saveState();
    renderVistasOperativas();
    return state;
  };

  global.sincronizarDesdeSheets = async function sincronizarDesdeSheets(payloadDirecto = null) {
    if (payloadDirecto && typeof payloadDirecto === "object") {
      return global.aplicarEstadoDesdeSheets(payloadDirecto);
    }

    const endpoint =
      global.CONFIG?.SHEETS_API_URL ||
      global.CONFIG?.API_URL ||
      global.CONFIG?.WEB_APP_URL ||
      "";

    if (!endpoint) {
      renderVistasOperativas();
      return state;
    }

    const separador = endpoint.includes("?") ? "&" : "?";
    const url = `${endpoint}${separador}accion=obtenerTodo&t=${Date.now()}`;

    const respuesta = await fetch(url, { method: "GET", cache: "no-store" });
    if (!respuesta.ok) {
      throw new Error(`Error HTTP ${respuesta.status} al sincronizar desde Google Sheets`);
    }

    const datos = await respuesta.json();
    return global.aplicarEstadoDesdeSheets(datos);
  };

  // Pintado inicial si ya existe estado previo en AppState
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderVistasOperativas);
  } else {
    renderVistasOperativas();
  }
})(window);
