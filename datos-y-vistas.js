/* ============================================================================
 * LA QUESERA - datos-y-vistas.js
 * Integración central con Google Sheets, normalización de datos,
 * cruce seguro entre hojas y renderizado de vistas operativas.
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

          // Limpia símbolos de moneda y espacios
          s = s.replace(/[^\d.,-]/g, "").trim();
          if (!s || s === "-" || s === "," || s === ".") return null;

          const tieneComa = s.includes(",");
          const tienePunto = s.includes(".");

          if (tieneComa && tienePunto) {
            // Determina cuál separador actúa como decimal según su última aparición
            if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
              s = s.replace(/\./g, "").replace(",", ".");
            } else {
              s = s.replace(/,/g, "");
            }
          } else if (tieneComa) {
            // Si hay una sola coma o varias, la coma decimal pasa a punto
            const partes = s.split(",");
            if (partes.length === 2 && partes[1].length <= 6) {
              s = `${partes[0].replace(/\./g, "")}.${partes[1]}`;
            } else {
              s = s.replace(/,/g, "");
            }
          } else if (tienePunto) {
            // Si tiene múltiples puntos tipo miles (ej. 1.250.000), los quita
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
        // Continúa con separación por delimitadores si no es JSON válido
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

  function rescatarCatalogoLocal() {
    const claves = [
      "la_quesera_state_v1",
      "la_quesera_state_backup_v1",
      "queso_artesanal_state_v5",
      "LA_QUESERA_APP_STATE_V1"
    ];
    let mejor = [];
    for (const k of claves) {
      try {
        const raw = global.localStorage?.getItem(k);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        const arr =
          Array.isArray(parsed?.catalogoMercancia) && parsed.catalogoMercancia.length
            ? parsed.catalogoMercancia
            : Array.isArray(parsed?.mercancia) && parsed.mercancia.length
              ? parsed.mercancia
              : Array.isArray(parsed?.inventario) && parsed.inventario.length
                ? parsed.inventario
                : [];
        if (arr.length > mejor.length) mejor = arr;
      } catch (_) {}
    }
    return mejor;
  }

  const catalogoInicial =
    Array.isArray(state.mercancia) && state.mercancia.length
      ? state.mercancia
      : Array.isArray(state.inventario) && state.inventario.length
        ? state.inventario
        : Array.isArray(state.catalogoMercancia) && state.catalogoMercancia.length
          ? state.catalogoMercancia
          : rescatarCatalogoLocal();

  state.usuarios = Array.isArray(state.usuarios) ? state.usuarios : [];
  state.inventario = catalogoInicial;
  state.mercancia = catalogoInicial;
  state.catalogoMercancia = catalogoInicial;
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
            // Ignora errores de cuota o almacenamiento restringido
          }
        };

  function invocarRender(nombreFn) {
    if (typeof global[nombreFn] === "function") {
      try {
        global[nombreFn]();
      } catch (err) {
        console.warn(`[La Quesera] Error al ejecutar ${nombreFn}:`, err);
      }
    }
  }

  function renderVistasOperativas() {
    invocarRender("renderInventario");
    invocarRender("renderDeposito");
    invocarRender("renderProveedores");
    invocarRender("renderClientes");
    invocarRender("renderCompras");
    invocarRender("renderVentas");
    invocarRender("renderBalance");
    invocarRender("renderReclamos");
    invocarRender("renderOfertasPedidos");
    invocarRender("renderVehiculos");
    invocarRender("renderChat");
    invocarRender("renderLogAuditoria");
    invocarRender("renderMapa");
    invocarRender("renderTodo");
  }

  // --------------------------------------------------------------------------
  // 3. CARGADORES POR HOJA DE GOOGLE SHEETS
  // --------------------------------------------------------------------------

  /**
- Hoja: USUARIOS
   */
  global.cargarHojaUsuarios = function cargarHojaUsuarios(filasUsuarios, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasUsuarios) || filasUsuarios.length === 0) {
      if (!silenciar) {
        invocarRender("renderClientes");
        invocarRender("renderProveedores");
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
      invocarRender("renderClientes");
      invocarRender("renderProveedores");
    }
  };

  /**
- Hoja: MERCANCÍA
- Columnas: id,nombre,unidadesCompra,unidadesVenta,permiteDetallado,actualizado_en
   */
  global.cargarHojaMercancia = function cargarHojaMercancia(filasMercancia, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasMercancia) || filasMercancia.length === 0) {
      if (!silenciar) {
        invocarRender("renderInventario");
        invocarRender("renderDeposito");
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

      // Aplica regla de negocio: bloquea "Unidad" si no se solicita explícitamente por regla especial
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
      state.mercancia = cargados;
      state.catalogoMercancia = cargados;
      saveState();
    }

    if (!silenciar) {
      invocarRender("renderInventario");
      invocarRender("renderDeposito");
    }
  };
  // --------------------------------------------------------------------------
  // 3. CARGADORES POR HOJA DE GOOGLE SHEETS
  // --------------------------------------------------------------------------

  /**
   * Hoja: USUARIOS
   */
  global.cargarHojaUsuarios = function cargarHojaUsuarios(filasUsuarios, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasUsuarios) || filasUsuarios.length === 0) {
      if (!silenciar) {
        invocarRender("renderClientes");
        invocarRender("renderProveedores");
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
      invocarRender("renderClientes");
      invocarRender("renderProveedores");
    }
  };

  /**
   * Hoja: MERCANCÍA
   * Columnas: id,nombre,unidadesCompra,unidadesVenta,permiteDetallado,actualizado_en
   */
  global.cargarHojaMercancia = function cargarHojaMercancia(filasMercancia, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasMercancia) || filasMercancia.length === 0) {
      if (!silenciar) {
        invocarRender("renderInventario");
        invocarRender("renderDeposito");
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

      // Aplica regla de negocio: bloquea "Unidad" si no se solicita explícitamente por regla especial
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
      invocarRender("renderInventario");
      invocarRender("renderDeposito");
    }
  };

  /**
   * Hoja: PROVEEDORES
   * Columnas: id,nombreTienda,telefono,productos,lat,lng,registrado_en
   */
  global.cargarHojaProveedores = function cargarHojaProveedores(filasProveedores, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasProveedores) || filasProveedores.length === 0) {
      if (!silenciar) {
        invocarRender("renderProveedores");
        invocarRender("renderMapa");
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
      invocarRender("renderProveedores");
      invocarRender("renderMapa");
    }
  };

  /**
   * Hoja: CLIENTES
   * Columnas: id,nombreApellidos,cedula,telefono,ubicacion,modalidadPedido,productos,lat,lng
   */
  global.cargarHojaClientes = function cargarHojaClientes(filasClientes, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasClientes) || filasClientes.length === 0) {
      if (!silenciar) {
        invocarRender("renderClientes");
        invocarRender("renderMapa");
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
      invocarRender("renderClientes");
      invocarRender("renderMapa");
    }
  };

  /**
   * Hoja: COMPRAS
   * Columnas: id,time,fecha,proveedorId,proveedorNombre,producto,unidad,cantidad,kgPorPano,kgTotales,precioCompraUsd,totalUsd,ubicacion,lat,lng
   */
  global.cargarHojaCompras = function cargarHojaCompras(filasCompras, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasCompras) || filasCompras.length === 0) {
      if (!silenciar) {
        invocarRender("renderCompras");
        invocarRender("renderDeposito");
        invocarRender("renderBalance");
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
      invocarRender("renderCompras");
      invocarRender("renderDeposito");
      invocarRender("renderBalance");
    }
  };

  /**
   * Hoja: VENTAS
   * Columnas: id,time,fecha,clienteId,clienteNombre,producto,idProducto,unidad,kilos,precioVentaUsd,totalVentaNetoUsd,abonoInicialUsd,restaUsd,devolucionKg,devolucionNota,lat,lng
   */
  global.cargarHojaVentas = function cargarHojaVentas(filasVentas, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasVentas) || filasVentas.length === 0) {
      if (!silenciar) {
        invocarRender("renderVentas");
        invocarRender("renderDeposito");
        invocarRender("renderBalance");
        invocarRender("renderMapa");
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
      invocarRender("renderVentas");
      invocarRender("renderDeposito");
      invocarRender("renderBalance");
      invocarRender("renderMapa");
    }
  };

  /**
   * Hoja: ABONOS
   * Columnas: id,fecha,ventaId,clienteId,clienteNombre,montoUsd,tipoMovimiento
   */
  global.cargarHojaAbonos = function cargarHojaAbonos(filasAbonos, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasAbonos) || filasAbonos.length === 0) {
      if (!silenciar) {
        invocarRender("renderVentas");
        invocarRender("renderBalance");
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
      invocarRender("renderVentas");
      invocarRender("renderBalance");
    }
  };

  /**
   * Hoja: GASTOS
   * Columnas: id,fecha,concepto,montoUsd,categoria
   */
  global.cargarHojaGastos = function cargarHojaGastos(filasGastos, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasGastos) || filasGastos.length === 0) {
      if (!silenciar) {
        invocarRender("renderBalance");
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
      invocarRender("renderBalance");
    }
  };

  /**
   * Hoja: MERMAS
   * Columnas: id_merma,fecha_hora,variedad,kilos_merma,motivo,id_referencia,costo_estimado_usd,notas,creado_por
   */
  global.cargarHojaMermas = function cargarHojaMermas(filasMermas, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasMermas) || filasMermas.length === 0) {
      if (!silenciar) {
        invocarRender("renderDeposito");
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
      invocarRender("renderDeposito");
    }
  };

  /**
   * Hoja: OFERTAS_PEDIDOS
   * Columnas: id_solicitud,fecha_hora,tipo_solicitud,id_usuario,nombre_usuario,rol_usuario,variedad,kilos_solicitados,precio_propuesto_usd,estado,respuesta_mediador,fecha_respuesta
   */
  global.cargarHojaOfertasPedidos = function cargarHojaOfertasPedidos(
    filasOfertasPedidos,
    opciones = {}
  ) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasOfertasPedidos) || filasOfertasPedidos.length === 0) {
      if (!silenciar) invocarRender("renderOfertasPedidos");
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

    if (!silenciar) invocarRender("renderOfertasPedidos");
  };

  /**
   * Fusiona entradas en AppState.reclamos sin duplicar ni sobrescribir ciegamente
   */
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
   * Columnas: id,fecha,tipo,referenciaId,motivo,kilosAfectados,montoUsd
   */
  global.cargarHojaReclamos = function cargarHojaReclamos(filasReclamos, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasReclamos) || filasReclamos.length === 0) {
      if (!silenciar) {
        invocarRender("renderReclamos");
        invocarRender("renderDeposito");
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
      invocarRender("renderReclamos");
      invocarRender("renderDeposito");
    }
  };

  /**
   * Hoja: QUEJAS_RECLAMOS
   * Columnas: id_reclamo,fecha_registro,tipo_actor,id_usuario,nombre_usuario,id_referencia_op,id_orden_despacho,motivo,severidad,descripcion,estado,resolucion,ajuste_usd,ajuste_kg,fecha_cierre,creado_por
   */
  global.cargarHojaQuejasReclamos = function cargarHojaQuejasReclamos(filasQuejas, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasQuejas) || filasQuejas.length === 0) {
      if (!silenciar) {
        invocarRender("renderReclamos");
        invocarRender("renderDeposito");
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
      invocarRender("renderReclamos");
      invocarRender("renderDeposito");
    }
  };

  /**
   * Hoja: VEHICULOS
   * Columnas: id,placa,marcaModelo,aseguradora,poliza,cobertura,vencimiento,km,mantenimiento
   */
  global.cargarHojaVehiculos = function cargarHojaVehiculos(filasVehiculos, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasVehiculos) || filasVehiculos.length === 0) {
      if (!silenciar) invocarRender("renderVehiculos");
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

    if (!silenciar) invocarRender("renderVehiculos");
  };

  /**
   * Hoja: INCIDENTES_VEHICULOS
   * Columnas: id_incidente,fecha_incidente,id_vehiculo,alias_vehiculo,tipo_incidente,sistema,descripcion,estado,proximo_recordatorio_opcional,id_gasto_vinculado,notas,creado_por
   */
  global.cargarHojaIncidentesVehiculos = function cargarHojaIncidentesVehiculos(
    filasIncidentes,
    opciones = {}
  ) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasIncidentes) || filasIncidentes.length === 0) {
      if (!silenciar) invocarRender("renderVehiculos");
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

    if (!silenciar) invocarRender("renderVehiculos");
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
   * Columnas: id,fechaHora,remitenteId,destinatarioId,destinatarioNombre,texto
   */
  global.cargarHojaMensajes = function cargarHojaMensajes(filasMensajes, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasMensajes) || filasMensajes.length === 0) {
      if (!silenciar) invocarRender("renderChat");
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

    if (!silenciar) invocarRender("renderChat");
  };

  /**
   * Hoja: CHAT_MENSAJES
   * Columnas: id_mensaje,fecha_hora,id_remitente,id_destinatario,mensaje,adjunto_,leido
   */
  global.cargarHojaChatMensajes = function cargarHojaChatMensajes(filasChat, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasChat) || filasChat.length === 0) {
      if (!silenciar) invocarRender("renderChat");
      return;
    }

    const cargados = [];
    const miId = String(global.CONFIG?.MEDIDOR_ID || "USR-0002").trim().toLowerCase();

    filasChat.forEach((row, idx) => {
      if (!row || typeof row !== "object") return;
      const idMensaje = String(row.id_mensaje || row.id || "").trim();
      const textoRaw = String(row.mensaje || row.texto || "").trim();
      const adjunto = String(row.adjunto_ || "").trim();

      if (!idMensaje && !textoRaw && !adjunto) return;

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
        textoFinal = `<strong>${destinatarioNombre}:</strong> ${textoRaw}`;
      }
      if (adjunto) {
        const enlace = `<a href="${adjuntoUrl}" target="_blank" rel="noopener noreferrer">Ver adjunto</a>`;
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

    if (!silenciar) invocarRender("renderChat");
  };

  /**
   * Hoja: LOG_AUDITORIA
   * Columnas: id_log,fecha_hora,id_usuario,evento,detalle
   */
  global.cargarHojaLogAuditoria = function cargarHojaLogAuditoria(filasLog, opciones = {}) {
    const silenciar = Boolean(opciones.silencioso);
    if (!Array.isArray(filasLog) || filasLog.length === 0) {
      if (!silenciar) invocarRender("renderLogAuditoria");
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

    if (!silenciar) invocarRender("renderLogAuditoria");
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
    invocarRender("renderLogAuditoria");
    return entrada;
  };
// 4. ORQUESTACIÓN CENTRAL: aplicarEstadoDesdeSheets Y sincronizarDesdeSheets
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

  function _normalizarCoordDecimal(valor) {
    if (valor === "" || valor === null || valor === undefined) return undefined;
    const num = Number(String(valor).replace(",", ".").trim());
    return Number.isFinite(num) ? num : undefined;
  }

  function _derivarClientesYProveedoresDesdeUsuarios(objetivoEstado) {
    if (!objetivoEstado || typeof objetivoEstado !== "object") return;
    const listaUsuarios = Array.isArray(objetivoEstado.usuarios) ? objetivoEstado.usuarios : [];
    if (!listaUsuarios.length) return;

    if (!Array.isArray(objetivoEstado.proveedores) || objetivoEstado.proveedores.length === 0) {
      objetivoEstado.proveedores = listaUsuarios
        .filter((u) => String(u.rol || "").trim().toLowerCase() === "productor")
        .map((u) => ({
          id: String(u.id_usuario || u.id || ""),
          nombreTienda: String(u.nombre || u.nombreTienda || ""),
          telefono: String(u.telefono || ""),
          zona: String(u.zona || ""),
          lat: _normalizarCoordDecimal(u.lat),
          lng: _normalizarCoordDecimal(u.lng),
          productos: []
        }));
    }

    if (!Array.isArray(objetivoEstado.clientes) || objetivoEstado.clientes.length === 0) {
      objetivoEstado.clientes = listaUsuarios
        .filter((u) => String(u.rol || "").trim().toLowerCase() === "comprador")
        .map((u) => ({
          id: String(u.id_usuario || u.id || ""),
          nombreApellidos: String(u.nombre || u.nombreApellidos || ""),
          cedula: String(u.cedula || u.rif || ""),
          telefono: String(u.telefono || ""),
          ubicacion: String(u.zona || u.ubicacion || ""),
          lat: _normalizarCoordDecimal(u.lat),
          lng: _normalizarCoordDecimal(u.lng),
          productos: []
        }));
    }
  }

  function _buscarTbodyPorTitulo(tituloRegex) {
    const candidatos = [...document.querySelectorAll("h1, h2, h3, h4, h5, label, div, span, p")];
    const heading = candidatos.find(
      (el) => el.children.length === 0 && tituloRegex.test(String(el.textContent || "").trim())
    );
    if (!heading) return null;

    let actual = heading.parentElement;
    for (let nivel = 0; nivel < 6 && actual; nivel++) {
      const tbodies = [...actual.querySelectorAll("tbody")].filter((tb) => tb.id !== "mercancia-tbody" && tb.id !== "deposito-tbody");
      if (tbodies.length === 1) return tbodies[0];
      if (tbodies.length > 1) return tbodies[0];
      actual = actual.parentElement;
    }
    return null;
  }

  function pintarClientesEnTabla() {
    const st = typeof state !== "undefined" ? state : (global.AppState || global.state);
    if (!st) return;

    const tbody =
      document.getElementById("clientes-tbody") ||
      _buscarTbodyPorTitulo(/^clientes registrados$/i);
    if (!tbody) return;

    const lista = Array.isArray(st.clientes) ? st.clientes : [];
    tbody.innerHTML = lista
      .map((c, idx) => {
        const nombre = String(c.nombreApellidos || c.nombre || "").trim();
        const cedula = String(c.cedula || c.rif || "—").trim() || "—";
        const telefono = String(c.telefono || "—").trim() || "—";
        const rubros = Array.isArray(c.productos) && c.productos.length > 0
          ? c.productos.join(", ")
          : (String(c.ubicacion || c.zona || "—").trim() || "—");
        const id = String(c.id || `cli-${idx + 1}`);

        return `
          <tr>
            <td><strong>${nombre}</strong></td>
            <td>${cedula}</td>
            <td>${telefono}</td>
            <td>${rubros}</td>
            <td>
              <button type="button" class="check-pill-accion" data-id="${id}">Editar</button>
              <button type="button" class="check-pill-accion check-pill-borrar" data-id="${id}">Borrar</button>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function pintarProveedoresEnTabla() {
    const st = typeof state !== "undefined" ? state : (global.AppState || global.state);
    if (!st) return;

    const tbody =
      document.getElementById("proveedores-tbody") ||
      _buscarTbodyPorTitulo(/^proveedores registrados$/i);
    if (!tbody) return;

    const lista = Array.isArray(st.proveedores) ? st.proveedores : [];
    tbody.innerHTML = lista
      .map((p, idx) => {
        const nombre = String(p.nombreTienda || p.nombre || "").trim();
        const telefono = String(p.telefono || "—").trim() || "—";
        const rubros = Array.isArray(p.productos) && p.productos.length > 0
          ? p.productos.join(", ")
          : (String(p.zona || "—").trim() || "—");
        const id = String(p.id || `prv-${idx + 1}`);

        return `
          <tr>
            <td><strong>${nombre}</strong></td>
            <td>${telefono}</td>
            <td>${rubros}</td>
            <td>${p.zona || "—"}</td>
            <td>
              <button type="button" class="check-pill-accion" data-id="${id}">Editar</button>
              <button type="button" class="check-pill-accion check-pill-borrar" data-id="${id}">Borrar</button>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  /**
   * Aplica un objeto/respuesta con filas de una o varias hojas sin sobreescribir
   * con vacíos y respetando el orden de dependencias.
   */
  global.aplicarEstadoDesdeSheets = function aplicarEstadoDesdeSheets(payload) {
    if (!payload || typeof payload !== "object") {
      if (typeof renderVistasOperativas === "function") renderVistasOperativas();
      pintarClientesEnTabla();
      pintarProveedoresEnTabla();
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

    // Paso 1: entidades base
    if (filasUsuarios && typeof global.cargarHojaUsuarios === "function") {
      global.cargarHojaUsuarios(filasUsuarios, optsSilenciosas);
    }
    if (filasMercancia && typeof global.cargarHojaMercancia === "function") {
      global.cargarHojaMercancia(filasMercancia, optsSilenciosas);
    }
    if (filasProveedores && typeof global.cargarHojaProveedores === "function") {
      global.cargarHojaProveedores(filasProveedores, optsSilenciosas);
    }
    if (filasClientes && typeof global.cargarHojaClientes === "function") {
      global.cargarHojaClientes(filasClientes, optsSilenciosas);
    }
    if (filasVehiculos && typeof global.cargarHojaVehiculos === "function") {
      global.cargarHojaVehiculos(filasVehiculos, optsSilenciosas);
    }

    // Derivar proveedores y clientes desde usuarios si no vinieron poblados aparte
    const stActual = typeof state !== "undefined" ? state : (global.AppState || global.state);
    _derivarClientesYProveedoresDesdeUsuarios(stActual);

    // Paso 2: operaciones y movimientos
    if (filasCompras && typeof global.cargarHojaCompras === "function") {
      global.cargarHojaCompras(filasCompras, optsSilenciosas);
    }
    if (filasVentas && typeof global.cargarHojaVentas === "function") {
      global.cargarHojaVentas(filasVentas, optsSilenciosas);
    }
    if (filasAbonos && typeof global.cargarHojaAbonos === "function") {
      global.cargarHojaAbonos(filasAbonos, optsSilenciosas);
    }
    if (filasGastos && typeof global.cargarHojaGastos === "function") {
      global.cargarHojaGastos(filasGastos, optsSilenciosas);
    }
    if (filasMermas && typeof global.cargarHojaMermas === "function") {
      global.cargarHojaMermas(filasMermas, optsSilenciosas);
    }
    if (filasOfertasPedidos && typeof global.cargarHojaOfertasPedidos === "function") {
      global.cargarHojaOfertasPedidos(filasOfertasPedidos, optsSilenciosas);
    }
    if (filasReclamos && typeof global.cargarHojaReclamos === "function") {
      global.cargarHojaReclamos(filasReclamos, optsSilenciosas);
    }
    if (filasQuejasReclamos && typeof global.cargarHojaQuejasReclamos === "function") {
      global.cargarHojaQuejasReclamos(filasQuejasReclamos, optsSilenciosas);
    }
    if (filasIncidentesVehiculos && typeof global.cargarHojaIncidentesVehiculos === "function") {
      global.cargarHojaIncidentesVehiculos(filasIncidentesVehiculos, optsSilenciosas);
    }

    // Paso 3: comunicación y auditoría
    if (filasMensajes && typeof global.cargarHojaMensajes === "function") {
      global.cargarHojaMensajes(filasMensajes, optsSilenciosas);
    }
    if (filasChatMensajes && typeof global.cargarHojaChatMensajes === "function") {
      global.cargarHojaChatMensajes(filasChatMensajes, optsSilenciosas);
    }
    if (filasLogAuditoria && typeof global.cargarHojaLogAuditoria === "function") {
      global.cargarHojaLogAuditoria(filasLogAuditoria, optsSilenciosas);
    }

    if (typeof saveState === "function") saveState();
    if (typeof renderVistasOperativas === "function") renderVistasOperativas();
    pintarClientesEnTabla();
    pintarProveedoresEnTabla();
    return state;
  };

  const SHEETS_ENDPOINT_POR_DEFECTO =
    "https://script.google.com/macros/s/AKfycbxjVyma7PX1WTBxufZ2b1k4Lia2bKkOQpR4z2tkpESXSWp9AbL-_qBg689uJLSdZ0Oz/exec";

  /**
   * Consulta el backend configurado (Google Apps Script / proxy) y sincroniza todas las hojas.
   * Si se pasa un payload directo, lo aplica sin requerir red.
   */
  global.sincronizarDesdeSheets = async function sincronizarDesdeSheets(payloadDirecto = null) {
    if (payloadDirecto && typeof payloadDirecto === "object") {
      return global.aplicarEstadoDesdeSheets(payloadDirecto);
    }

    const endpoint =
      global.CONFIG?.SHEETS_API_URL ||
      global.CONFIG?.API_URL ||
      global.CONFIG?.WEB_APP_URL ||
      SHEETS_ENDPOINT_POR_DEFECTO;

    if (!endpoint) {
      if (typeof renderVistasOperativas === "function") renderVistasOperativas();
      pintarClientesEnTabla();
      pintarProveedoresEnTabla();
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

function obtenerCatalogoActivoMercancia() {
    const fuentes = [state.mercancia, state.inventario, state.catalogoMercancia];
    for (let i = 0; i < fuentes.length; i++) {
      if (Array.isArray(fuentes[i]) && fuentes[i].length > 0) {
        return fuentes[i];
      }
    }
    return [];
  }

  function sincronizarCatalogoEnEstado(nuevaLista) {
    const lista = Array.isArray(nuevaLista) ? nuevaLista : [];
    state.mercancia = lista;
    state.inventario = lista;
    state.catalogoMercancia = lista;
    saveState();
  }

  function ejecutarEdicionRubro(id, nombreFallback, itemFallback) {
    if (typeof global.editarRubroMercancia === "function") {
      global.editarRubroMercancia(id);
      return;
    }
    if (typeof global.abrirModalNuevoRubro === "function") {
      global.abrirModalNuevoRubro({ id, nombre: nombreFallback, item: itemFallback });
      return;
    }
    const actual = obtenerCatalogoActivoMercancia().find(
      (x, i) => String(x?.id || `mrc-${i + 1}`) === String(id)
    );
    const nombreActual = String(actual?.nombre || actual?.producto || actual?.rubro || nombreFallback || "").trim();
    const nuevoNombre = global.prompt ? global.prompt("Editar nombre del rubro:", nombreActual) : null;
    if (!nuevoNombre || !String(nuevoNombre).trim()) return;

    const limpio = normalizarProducto(nuevoNombre);
    const actualizada = obtenerCatalogoActivoMercancia().map((x, i) => {
      const xId = String(x?.id || `mrc-${i + 1}`);
      if (xId !== String(id)) return x;
      return {
        ...x,
        id: xId,
        nombre: limpio,
        actualizadoEn: hoyISO()
      };
    });

    sincronizarCatalogoEnEstado(actualizada);
    pintarMercanciaEnTabla();
    if (typeof global.enviarASheetsSeguro === "function") {
      global.enviarASheetsSeguro({ action: "actualizarRubro", id, nombre: limpio });
    }
  }

  async function ejecutarEliminacionRubro(id, nombre) {
    if (global.confirm && !global.confirm(`¿Eliminar el rubro "${nombre}"?`)) return;

    const claveId = String(id || "").trim();
    const claveNombre = String(nombre || "").trim().toLowerCase();

    const filtrada = obtenerCatalogoActivoMercancia().filter((x, i) => {
      const xId = String(x?.id || `mrc-${i + 1}`).trim();
      const xNombre = String(x?.nombre || x?.producto || x?.rubro || "").trim().toLowerCase();
      return !(xId === claveId || (claveNombre && xNombre === claveNombre && !x?.id));
    });

    sincronizarCatalogoEnEstado(filtrada);
    pintarMercanciaEnTabla();

    if (typeof global.enviarASheetsSeguro === "function") {
      try {
        await global.enviarASheetsSeguro({ action: "eliminarRubro", id: claveId, nombre });
      } catch (err) {
        console.warn("[La Quesera] Error al sincronizar eliminación en Sheets:", err);
      }
    }
  }

  function asegurarContenedorChipsMercancia(tbody) {
    const tabla = tbody.closest("table");
    if (!tabla || !tabla.parentElement) return null;

    let contenedor = document.getElementById("mercancia-chips-rubros");
    if (!contenedor) {
      contenedor = document.createElement("div");
      contenedor.id = "mercancia-chips-rubros";
      contenedor.style.cssText =
        "display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px 0;padding:10px;border:1px solid #e5e7eb;border-radius:10px;background:#fafafa;";
      tabla.parentElement.insertBefore(contenedor, tabla);
    }
    return contenedor;
  }

  function pintarMercanciaEnTabla() {
    const tbody = document.getElementById("mercancia-tbody");
    if (!tbody) return;

    const lista = obtenerCatalogoActivoMercancia();
    const chipsBox = asegurarContenedorChipsMercancia(tbody);

    if (chipsBox) {
      chipsBox.innerHTML = lista
        .map((item, idx) => {
          const id = String(item?.id || `mrc-${idx + 1}`);
          const nombre = String(item?.nombre || item?.producto || item?.rubro || "").trim() || "Producto";
          return `
            <div class="mrc-rubro-chip" data-id="${id}" style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border:1px solid #d1d5db;border-radius:999px;background:#ffffff;font-size:13px;">
              <span class="mrc-rubro-chip-nombre">${nombre}</span>
              <button type="button" class="mrc-chip-editar" data-id="${id}" title="Editar rubro" aria-label="Editar ${nombre}" style="border:none;background:transparent;cursor:pointer;padding:0 2px;line-height:1;">✎</button>
              <button type="button" class="mrc-chip-borrar" data-id="${id}" title="Eliminar rubro" aria-label="Eliminar ${nombre}" style="border:none;background:transparent;cursor:pointer;padding:0 2px;line-height:1;color:#b91c1c;">✕</button>
              <span class="mrc-id-oculto" data-id="${id}" style="display:none;">${id}</span>
            </div>
          `;
        })
        .join("");

      chipsBox.querySelectorAll(".mrc-chip-editar").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.getAttribute("data-id");
          const chip = btn.closest(".mrc-rubro-chip");
          const nombre = chip?.querySelector(".mrc-rubro-chip-nombre")?.textContent?.trim() || "";
          ejecutarEdicionRubro(id, nombre);
        });
      });

      chipsBox.querySelectorAll(".mrc-chip-borrar").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.getAttribute("data-id");
          const chip = btn.closest(".mrc-rubro-chip");
          const nombre = chip?.querySelector(".mrc-rubro-chip-nombre")?.textContent?.trim() || "";
          ejecutarEliminacionRubro(id, nombre);
        });
      });
    }

    tbody.innerHTML = lista
      .map((item, idx) => {
        const nombre = String(item?.nombre || item?.producto || item?.rubro || "").trim();
        const uCompra = Array.isArray(item?.unidadesCompra)
          ? item.unidadesCompra.join(", ")
          : String(item?.unidadesCompra || "");
        const uVenta = Array.isArray(item?.unidadesVenta)
          ? item.unidadesVenta.join(", ")
          : String(item?.unidadesVenta || "");
        const fracc =
          item?.permiteDetallado === true || String(item?.permiteDetallado).toLowerCase() === "true"
            ? "Detallado / Peso"
            : "Unidad Cerrada";
        const id = String(item?.id || `mrc-${idx + 1}`);

        return `
          <tr data-id="${id}">
            <td><strong>${nombre}</strong></td>
            <td>${uCompra}</td>
            <td>${uVenta}</td>
            <td>${fracc}</td>
            <td>
              <div style="display:inline-flex;align-items:center;gap:6px;white-space:nowrap;">
                <button type="button" class="check-pill-accion btn-editar-fila" data-id="${id}">Editar</button>
                <button type="button" class="check-pill-accion check-pill-borrar btn-eliminar-fila" data-id="${id}">Eliminar</button>
                <span class="mrc-id-oculto" data-id="${id}" style="display:none;">${id}</span>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll(".btn-editar-fila").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const fila = btn.closest("tr");
        const nombre = fila?.querySelector("td strong")?.textContent?.trim() || "";
        ejecutarEdicionRubro(id, nombre);
      });
    });

    tbody.querySelectorAll(".btn-eliminar-fila").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const fila = btn.closest("tr");
        const nombre = fila?.querySelector("td strong")?.textContent?.trim() || "";
        ejecutarEliminacionRubro(id, nombre);
      });
    });
  }

  if (typeof global.renderInventario !== "function") {
    global.renderInventario = pintarMercanciaEnTabla;
  }

  global.renderDeposito = function renderDeposito() {
    const tbody = document.getElementById("deposito-tbody");
    if (!tbody) return;

    const productos = Array.isArray(state.inventario) ? state.inventario : [];

    const filas = productos.map(function (p) {
      const clave = normalizarProducto(p.nombre).toLowerCase();

      const comprado = state.compras
        .filter(function (c) {
          return normalizarProducto(c.producto).toLowerCase() === clave;
        })
        .reduce(function (s, c) {
          return s + (Number(c.kgTotales) || 0);
        }, 0);

      const vendido = state.ventas
        .filter(function (v) {
          return normalizarProducto(v.producto).toLowerCase() === clave;
        })
        .reduce(function (s, v) {
          return s + Math.max(0, (Number(v.kilos) || 0) - (Number(v.devolucionKg) || 0));
        }, 0);

      const merma = state.mermas
        .filter(function (m) {
          return normalizarProducto(m.producto || m.variedad).toLowerCase() === clave;
        })
        .reduce(function (s, m) {
          return s + (Number(m.kg) || 0);
        }, 0);

      const disponible = Math.max(0, comprado - vendido - merma);

      return `
        <tr>
          <td><strong>${p.nombre || ""}</strong></td>
          <td>${comprado.toFixed(2)} kg</td>
          <td>${vendido.toFixed(2)} kg</td>
          <td>${merma.toFixed(2)} kg</td>
          <td><strong>${disponible.toFixed(2)} kg</strong></td>
        </tr>
      `;
    });

    tbody.innerHTML = filas.join("");
  };

  global.pintarMercanciaEnTabla = pintarMercanciaEnTabla;
  global.pintarClientesEnTabla = pintarClientesEnTabla;
  global.pintarProveedoresEnTabla = pintarProveedoresEnTabla;
  if (typeof global.renderClientes !== "function") {
    global.renderClientes = pintarClientesEnTabla;
  }
  if (typeof global.renderProveedores !== "function") {
    global.renderProveedores = pintarProveedoresEnTabla;
  }
})(window);
