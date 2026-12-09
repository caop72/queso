/**
 * ============================================================================
 * DEPOSITO-TERCEROS.JS — RUBROS, PADRÓN, ADSCRIPCIÓN, CARRITO Y DEPÓSITO
 * ============================================================================
 */
'use strict';

// ============================================================================
// 1. CATÁLOGO UNIVERSAL DE RUBROS (BASE PARA CARRITO, DEPÓSITO Y AGENTE IA)
// ============================================================================
function guardarRubroCatalogo(datosRubro = {}) {
  const nombre = String(datosRubro.nombre || '').trim();
  if (!nombre) {
    mostrarNotificacion('Indica el nombre del rubro o producto.', 'error');
    return null;
  }

  const existenteIdx = datosRubro.id
    ? AppState.catalogoRubros.findIndex((r) => r.id === datosRubro.id)
    : -1;

  const registro = {
    id: existenteIdx >= 0 ? AppState.catalogoRubros[existenteIdx].id : generarIdUnico('RUB'),
    nombre,
    unidadCompra: String(datosRubro.unidadCompra || 'kg').trim(),
    unidadVenta: String(datosRubro.unidadVenta || 'kg').trim(),
    precioRefUsd: redondear2(datosRubro.precioRefUsd || 0),
    origen: String(datosRubro.origen || '').trim(),
    procesoDespacho: String(datosRubro.procesoDespacho || '').trim(),
    tiempoEntrega: String(datosRubro.tiempoEntrega || '').trim(),
    descripcion: String(datosRubro.descripcion || '').trim(),
    activo: datosRubro.activo !== false,
    actualizadoEn: ahoraISO()
  };

  if (existenteIdx >= 0) {
    AppState.catalogoRubros[existenteIdx] = registro;
  } else {
    AppState.catalogoRubros.push(registro);
  }

  guardarEstadoLocal();
  apiCall('guardarRubro', registro);
  renderizarCatalogoRubrosUI();
  mostrarNotificacion(`Rubro "${registro.nombre}" guardado.`, 'success');
  return registro;
}

function renderizarCatalogoRubrosUI() {
  const cont = document.getElementById('lista-catalogo-rubros');
  if (!cont) return;

  if (!AppState.catalogoRubros.length) {
    cont.innerHTML = '<p class="estado-vacio">Aún no has registrado rubros en el catálogo.</p>';
    return;
  }

  cont.innerHTML = AppState.catalogoRubros.map((r) => `
    <div class="tarjeta-item" data-rubro-id="${escapeHtml(r.id)}">
      <div class="tarjeta-cabecera">
        <strong>${escapeHtml(r.nombre)}</strong>
        <span class="badge-estado ${r.activo ? 'activo' : 'inactivo'}">${r.activo ? 'Activo' : 'Pausado'}</span>
      </div>
      <div class="tarjeta-meta">
        <span>Compra: <strong>${escapeHtml(r.unidadCompra)}</strong></span>
        <span>Venta: <strong>${escapeHtml(r.unidadVenta)}</strong></span>
        <span>Ref: <strong>${formatearUsd(r.precioRefUsd)}</strong></span>
      </div>
      ${r.origen ? `<div class="tarjeta-detalle">Origen: ${escapeHtml(r.origen)}</div>` : ''}
      ${r.tiempoEntrega ? `<div class="tarjeta-detalle">Entrega: ${escapeHtml(r.tiempoEntrega)}</div>` : ''}
    </div>
  `).join('');
}

// ============================================================================
// 2. PROVEEDORES Y CLIENTES (CON DISTANCIA DINÁMICA SEGÚN MODO DEL MEDIADOR)
// ============================================================================
function enriquecerConDistancia(entidad) {
  const origenMediador = obtenerUbicacionActivaMediador();
  const latEnt = Number(entidad.lat);
  const lngEnt = Number(entidad.lng);

  if (!origenMediador || !Number.isFinite(latEnt) || !Number.isFinite(lngEnt)) {
    return {
      ...entidad,
      distanciaKm: null,
      textoDistancia: !origenMediador
        ? 'Ubicación del mediador no definida'
        : 'Sin coordenadas registradas'
    };
  }

  const dist = calcularDistanciaKm(origenMediador.lat, origenMediador.lng, latEnt, lngEnt);
  return {
    ...entidad,
    distanciaKm: dist,
    textoDistancia: dist !== null ? `${dist} km (${origenMediador.etiqueta})` : 'Sin distancia'
  };
}

function guardarProveedor(datos = {}) {
  const nombre = String(datos.nombre || '').trim();
  if (!nombre) {
    mostrarNotificacion('El nombre del proveedor es obligatorio.', 'error');
    return null;
  }

  if (!tienePermisoPlan('maxProveedores')) {
    const limite = obtenerConfigPlan().maxProveedores;
    if (!datos.id && AppState.proveedores.length >= limite) {
      mostrarNotificacion(`Tu plan actual permite hasta ${limite} proveedores.`, 'warning');
      return null;
    }
  }

  const idx = datos.id ? AppState.proveedores.findIndex((p) => p.id === datos.id) : -1;
  const registro = {
    id: idx >= 0 ? AppState.proveedores[idx].id : generarIdUnico('PRV'),
    nombre,
    cedula: String(datos.cedula || '').trim(),
    telefono: String(datos.telefono || '').trim(),
    zona: String(datos.zona || '').trim(),
    lat: datos.lat !== '' && datos.lat !== undefined && datos.lat !== null ? Number(datos.lat) : null,
    lng: datos.lng !== '' && datos.lng !== undefined && datos.lng !== null ? Number(datos.lng) : null,
    rubros: Array.isArray(datos.rubros) ? datos.rubros : String(datos.rubros || '').split(',').map((s) => s.trim()).filter(Boolean),
    saldoPendienteUsd: idx >= 0 ? AppState.proveedores[idx].saldoPendienteUsd : redondear2(datos.saldoPendienteUsd || 0),
    activo: datos.activo !== false,
    creadoEn: idx >= 0 ? AppState.proveedores[idx].creadoEn : ahoraISO()
  };

  if (idx >= 0) AppState.proveedores[idx] = registro;
  else AppState.proveedores.push(registro);

  guardarEstadoLocal();
  apiCall('guardarProveedor', registro);
  renderizarProveedoresUI();
  mostrarNotificacion(`Proveedor "${registro.nombre}" guardado.`, 'success');
  return registro;
}

function guardarCliente(datos = {}) {
  const nombre = String(datos.nombre || '').trim();
  if (!nombre) {
    mostrarNotificacion('El nombre del cliente es obligatorio.', 'error');
    return null;
  }

  const idx = datos.id ? AppState.clientes.findIndex((c) => c.id === datos.id) : -1;
  const maxClientes = obtenerConfigPlan().maxClientes;
  if (idx < 0 && Number.isFinite(maxClientes) && AppState.clientes.length >= maxClientes) {
    mostrarNotificacion(`Tu plan actual permite hasta ${maxClientes} clientes activos.`, 'warning');
    return null;
  }

  const registro = {
    id: idx >= 0 ? AppState.clientes[idx].id : generarIdUnico('CLI'),
    nombre,
    cedula: String(datos.cedula || '').trim(),
    telefono: String(datos.telefono || '').trim(),
    zona: String(datos.zona || '').trim(),
    lat: datos.lat !== '' && datos.lat !== undefined && datos.lat !== null ? Number(datos.lat) : null,
    lng: datos.lng !== '' && datos.lng !== undefined && datos.lng !== null ? Number(datos.lng) : null,
    modalidadCompra: datos.modalidadCompra === 'totales' ? 'totales' : 'piezas',
    rubrosInteres: Array.isArray(datos.rubrosInteres)
      ? datos.rubrosInteres
      : String(datos.rubrosInteres || '').split(',').map((s) => s.trim()).filter(Boolean),
    pin: String(datos.pin || '').trim(),
    saldoPendienteUsd: idx >= 0 ? AppState.clientes[idx].saldoPendienteUsd : redondear2(datos.saldoPendienteUsd || 0),
    activo: datos.activo !== false,
    creadoEn: idx >= 0 ? AppState.clientes[idx].creadoEn : ahoraISO()
  };

  if (idx >= 0) AppState.clientes[idx] = registro;
  else AppState.clientes.push(registro);

  guardarEstadoLocal();
  apiCall('guardarCliente', registro);
  renderizarClientesUI();
  mostrarNotificacion(`Cliente "${registro.nombre}" guardado.`, 'success');
  return registro;
}

function renderizarProveedoresUI() {
  const cont = document.getElementById('lista-proveedores');
  if (!cont) return;
  if (!AppState.proveedores.length) {
    cont.innerHTML = '<p class="estado-vacio">No hay proveedores registrados.</p>';
    return;
  }

  cont.innerHTML = AppState.proveedores.map((p) => {
    const info = enriquecerConDistancia(p);
    return `
      <div class="tarjeta-item" data-proveedor-id="${escapeHtml(p.id)}">
        <div class="tarjeta-cabecera">
          <strong>${escapeHtml(p.nombre)}</strong>
          <span>Saldo: <strong>${formatearUsd(p.saldoPendienteUsd)}</strong></span>
        </div>
        <div class="tarjeta-meta">
          <span>Zona: ${escapeHtml(p.zona || 'Sin zona')}</span>
          <span>${escapeHtml(info.textoDistancia)}</span>
        </div>
        ${p.telefono ? `<div class="tarjeta-detalle">Tel: ${escapeHtml(p.telefono)}</div>` : ''}
      </div>
    `;
  }).join('');
}

function renderizarClientesUI() {
  const cont = document.getElementById('lista-clientes');
  if (!cont) return;
  if (!AppState.clientes.length) {
    cont.innerHTML = '<p class="estado-vacio">No hay clientes registrados.</p>';
    return;
  }

  cont.innerHTML = AppState.clientes.map((c) => {
    const info = enriquecerConDistancia(c);
    return `
      <div class="tarjeta-item" data-cliente-id="${escapeHtml(c.id)}">
        <div class="tarjeta-cabecera">
          <strong>${escapeHtml(c.nombre)}</strong>
          <span>Saldo: <strong>${formatearUsd(c.saldoPendienteUsd)}</strong></span>
        </div>
        <div class="tarjeta-meta">
          <span>Modalidad: <strong>${escapeHtml(c.modalidadCompra)}</strong></span>
          <span>${escapeHtml(info.textoDistancia)}</span>
        </div>
        ${c.zona ? `<div class="tarjeta-detalle">Zona: ${escapeHtml(c.zona)}</div>` : ''}
      </div>
    `;
  }).join('');
}

// ============================================================================
// 3. ADSCRIPCIÓN DIGITAL ("TARJETA DIGITAL") Y APROBACIÓN AL PADRÓN
// ============================================================================
async function enviarSolicitudAdscripcionPublica(datosProspecto, mediadorDestinoId = '') {
  const nombre = String(datosProspecto.nombre || '').trim();
  const telefono = String(datosProspecto.telefono || '').trim();
  if (!nombre || !telefono) {
    mostrarNotificacion('Completa al menos tu nombre y teléfono para adscribirte.', 'error');
    return null;
  }

  const solicitud = {
    id: generarIdUnico('ADS'),
    mediadorDestinoId: mediadorDestinoId || AppState.sesion.usuarioId || '',
    nombre,
    cedula: String(datosProspecto.cedula || '').trim(),
    telefono,
    zona: String(datosProspecto.zona || '').trim(),
    lat: Number.isFinite(Number(datosProspecto.lat)) ? Number(datosProspecto.lat) : null,
    lng: Number.isFinite(Number(datosProspecto.lng)) ? Number(datosProspecto.lng) : null,
    modalidadCompra: datosProspecto.modalidadCompra === 'totales' ? 'totales' : 'piezas',
    rubrosInteres: Array.isArray(datosProspecto.rubrosInteres) ? datosProspecto.rubrosInteres : [],
    estado: 'pendiente',
    creadoEn: ahoraISO()
  };

  AppState.adscripcionesPendientes.push(solicitud);
  guardarEstadoLocal();
  await apiCall('registrarAdscripcion', solicitud, { encolarSiFalla: true });
  renderizarAdscripcionesPendientesUI();
  mostrarNotificacion('Solicitud de adscripción enviada. Queda pendiente de validación.', 'success');
  return solicitud;
}

function aprobarAdscripcion(solicitudId, pinAsignado = '') {
  const idx = AppState.adscripcionesPendientes.findIndex((a) => a.id === solicitudId);
  if (idx < 0) return null;

  const sol = AppState.adscripcionesPendientes[idx];
  const nuevoCliente = guardarCliente({
    nombre: sol.nombre,
    cedula: sol.cedula,
    telefono: sol.telefono,
    zona: sol.zona,
    lat: sol.lat,
    lng: sol.lng,
    modalidadCompra: sol.modalidadCompra,
    rubrosInteres: sol.rubrosInteres,
    pin: pinAsignado || String(Math.floor(1000 + Math.random() * 9000))
  });

  if (!nuevoCliente) return null;

  AppState.adscripcionesPendientes.splice(idx, 1);
  guardarEstadoLocal();
  apiCall('aprobarAdscripcion', { solicitudId, clienteId: nuevoCliente.id, pin: nuevoCliente.pin });
  renderizarAdscripcionesPendientesUI();
  mostrarNotificacion(`"${nuevoCliente.nombre}" adscrito al padrón (PIN: ${nuevoCliente.pin}).`, 'success');
  return nuevoCliente;
}

function rechazarAdscripcion(solicitudId) {
  const idx = AppState.adscripcionesPendientes.findIndex((a) => a.id === solicitudId);
  if (idx < 0) return;
  const [eliminada] = AppState.adscripcionesPendientes.splice(idx, 1);
  guardarEstadoLocal();
  apiCall('rechazarAdscripcion', { solicitudId });
  renderizarAdscripcionesPendientesUI();
  mostrarNotificacion(`Solicitud de "${eliminada.nombre}" descartada.`, 'info');
}

function renderizarAdscripcionesPendientesUI() {
  const cont = document.getElementById('lista-adscripciones-pendientes');
  if (!cont) return;

  if (!AppState.adscripcionesPendientes.length) {
    cont.innerHTML = '<p class="estado-vacio">No hay solicitudes de adscripción pendientes.</p>';
    return;
  }

  cont.innerHTML = AppState.adscripcionesPendientes.map((a) => `
    <div class="tarjeta-item" data-adscripcion-id="${escapeHtml(a.id)}">
      <div class="tarjeta-cabecera">
        <strong>${escapeHtml(a.nombre)}</strong>
        <span class="badge-estado pendiente">Pendiente</span>
      </div>
      <div class="tarjeta-meta">
        <span>Tel: ${escapeHtml(a.telefono)}</span>
        <span>Zona: ${escapeHtml(a.zona || 'No indicada')}</span>
      </div>
      <div class="tarjeta-acciones">
        <button type="button" class="btn-primario" onclick="aprobarAdscripcion('${escapeHtml(a.id)}')">Aprobar</button>
        <button type="button" class="btn-secundario" onclick="rechazarAdscripcion('${escapeHtml(a.id)}')">Descartar</button>
      </div>
    </div>
  `).join('');
}

// ============================================================================
// 4. CARRITO REMOTO DE COMPRADORES (SOLICITUDES DESDE ENLACE DIGITAL)
// ============================================================================
function agregarAlCarritoPublico(rubroId, cantidad) {
  const rubro = AppState.catalogoRubros.find((r) => r.id === rubroId);
  const cant = redondear2(cantidad);
  if (!rubro || cant <= 0) {
    mostrarNotificacion('Selecciona un rubro y una cantidad válida.', 'error');
    return;
  }

  const existente = AppState.carritoPublico.find((item) => item.rubroId === rubro.id);
  if (existente) {
    existente.cantidad = redondear2(existente.cantidad + cant);
    existente.subtotalEstimadoUsd = redondear2(existente.cantidad * existente.precioUnitUsd);
  } else {
    AppState.carritoPublico.push({
      rubroId: rubro.id,
      nombreRubro: rubro.nombre,
      unidad: rubro.unidadVenta,
      cantidad: cant,
      precioUnitUsd: rubro.precioRefUsd,
      subtotalEstimadoUsd: redondear2(cant * rubro.precioRefUsd)
    });
  }

  renderizarCarritoPublicoUI();
  mostrarNotificacion(`Agregado: ${cant} ${rubro.unidadVenta} de ${rubro.nombre}.`, 'success');
}

async function enviarPedidoCarritoRemoto(datosComprador = {}, mediadorDestinoId = '') {
  if (!AppState.carritoPublico.length) {
    mostrarNotificacion('Tu carrito está vacío.', 'warning');
    return null;
  }

  const totalEstimadoUsd = redondear2(
    AppState.carritoPublico.reduce((acc, item) => acc + redondear2(item.subtotalEstimadoUsd), 0)
  );

  const pedido = {
    id: generarIdUnico('PED'),
    mediadorDestinoId: mediadorDestinoId || AppState.sesion.usuarioId || '',
    clienteNombre: String(datosComprador.nombre || '').trim(),
    telefono: String(datosComprador.telefono || '').trim(),
    zona: String(datosComprador.zona || '').trim(),
    items: AppState.carritoPublico.map((x) => ({ ...x })),
    totalEstimadoUsd,
    estado: 'por_despachar',
    creadoEn: ahoraISO()
  };

  AppState.pedidosCarritoRemoto.push(pedido);
  AppState.carritoPublico = [];
  guardarEstadoLocal();
  await apiCall('registrarPedidoRemoto', pedido, { encolarSiFalla: true });
  renderizarCarritoPublicoUI();
  renderizarPedidosRemotosUI();
  mostrarNotificacion('Pedido enviado al mediador para confirmación y pesaje.', 'success');
  return pedido;
}

function renderizarCarritoPublicoUI() {
  const cont = document.getElementById('resumen-carrito-publico');
  if (!cont) return;

  if (!AppState.carritoPublico.length) {
    cont.innerHTML = '<p class="estado-vacio">Carrito vacío.</p>';
    return;
  }

  const total = redondear2(AppState.carritoPublico.reduce((s, i) => s + i.subtotalEstimadoUsd, 0));
  cont.innerHTML = `
    <ul class="lista-carrito">
      ${AppState.carritoPublico.map((item) => `
        <li>
          <span>${escapeHtml(item.nombreRubro)} (${item.cantidad} ${escapeHtml(item.unidad)})</span>
          <strong>${formatearUsd(item.subtotalEstimadoUsd)}</strong>
        </li>
      `).join('')}
    </ul>
    <div class="carrito-total">Total estimado: <strong>${formatearUsd(total)}</strong></div>
  `;
}

function renderizarPedidosRemotosUI() {
  const cont = document.getElementById('lista-pedidos-remotos');
  if (!cont) return;

  if (!AppState.pedidosCarritoRemoto.length) {
    cont.innerHTML = '<p class="estado-vacio">No hay pedidos remotos pendientes.</p>';
    return;
  }

  cont.innerHTML = AppState.pedidosCarritoRemotos.map((p) => `
    <div class="tarjeta-item" data-pedido-id="${escapeHtml(p.id)}">
      <div class="tarjeta-cabecera">
        <strong>${escapeHtml(p.clienteNombre || 'Comprador')}</strong>
        <span class="badge-estado pendiente">${escapeHtml(p.estado)}</span>
      </div>
      <div class="tarjeta-meta">
        <span>Ítems: ${p.items.length}</span>
        <span>Estimado: <strong>${formatearUsd(p.totalEstimadoUsd)}</strong></span>
      </div>
    </div>
  `).join('');
}

// ============================================================================
// 5. DEPÓSITO Y MERMA REAL (SIN DOBLE CONTABILIZACIÓN)
// ============================================================================
function registrarMermaReal({ rubroId, cantidad, unidad = '', motivo = '', tasaNegociada = null }) {
  const rubro = AppState.catalogoRubros.find((r) => r.id === rubroId);
  const cant = redondear2(cantidad);
  if (!rubro || cant <= 0) {
    mostrarNotificacion('Indica el rubro y una cantidad de merma mayor a 0.', 'error');
    return null;
  }

  const registro = {
    id: generarIdUnico('MRM'),
    rubroId: rubro.id,
    nombreRubro: rubro.nombre,
    cantidad: cant,
    unidad: unidad || rubro.unidadVenta || rubro.unidadCompra || 'kg',
    motivo: String(motivo || 'Merma operativa').trim(),
    tasaCongelada: Number(tasaNegociada) > 0 ? redondear2(tasaNegociada) : redondear2(AppState.tasaCambio.bcvOficial),
    fecha: fechaHoyISO(),
    creadoEn: ahoraISO()
  };

  AppState.mermas.push(registro);
  guardarEstadoLocal();
  apiCall('registrarMerma', registro);
  renderizarDepositoUI();
  mostrarNotificacion(`Merma registrada: ${cant} ${registro.unidad} de ${registro.nombreRubro}.`, 'info');
  return registro;
}

/**
 * Calcula stock disponible y merma real por rubro sin mezclar pérdida con disponible.
 * Stock disponible = Entradas (compras/ajustes positivos) - Salidas (ventas) - Mermas explícitas.
 */
function calcularResumenDepositoPorRubro() {
  return AppState.catalogoRubros.map((rubro) => {
    let entradas = 0;
    let salidas = 0;
    let mermaReal = 0;

    AppState.compras.forEach((c) => {
      if (Array.isArray(c.items)) {
        c.items.forEach((it) => {
          if (it.rubroId === rubro.id) entradas = redondear2(entradas + redondear2(it.cantidad));
        });
      } else if (c.rubroId === rubro.id) {
        entradas = redondear2(entradas + redondear2(c.cantidad));
      }
    });

    AppState.ventas.forEach((v) => {
      if (Array.isArray(v.items)) {
        v.items.forEach((it) => {
          if (it.rubroId === rubro.id) salidas = redondear2(salidas + redondear2(it.cantidad));
        });
      } else if (v.rubroId === rubro.id) {
        salidas = redondear2(salidas + redondear2(v.cantidad));
      }
    });

    AppState.mermas.forEach((m) => {
      if (m.rubroId === rubro.id) {
        mermaReal = redondear2(mermaReal + redondear2(m.cantidad));
      }
    });

    const stockDisponible = redondear2(entradas - salidas - mermaReal);

    return {
      rubroId: rubro.id,
      nombreRubro: rubro.nombre,
      unidad: rubro.unidadVenta || rubro.unidadCompra || 'kg',
      entradas,
      salidas,
      mermaReal,
      stockDisponible
    };
  });
}

function renderizarDepositoUI() {
  const cont = document.getElementById('resumen-deposito-rubros');
  if (!cont) return;

  const filas = calcularResumenDepositoPorRubro();
  if (!filas.length) {
    cont.innerHTML = '<p class="estado-vacio">Agrega rubros al catálogo para ver existencias y merma.</p>';
    return;
  }

  cont.innerHTML = filas.map((f) => `
    <div class="tarjeta-item" data-deposito-rubro="${escapeHtml(f.rubroId)}">
      <div class="tarjeta-cabecera">
        <strong>${escapeHtml(f.nombreRubro)}</strong>
        <span>Disponible: <strong>${f.stockDisponible} ${escapeHtml(f.unidad)}</strong></span>
      </div>
      <div class="tarjeta-meta">
        <span>Entradas: ${f.entradas}</span>
        <span>Despachos: ${f.salidas}</span>
        <span>Merma real: <strong>${f.mermaReal}</strong></span>
      </div>
    </div>
  `).join('');
}

// ============================================================================
// 6. REFERIDOS (8 MEDIADORES = 2 MESES EXONERADOS) Y GESTIÓN DEL CREADOR
// ============================================================================
function registrarReferidoMediador(nombreMediador, contacto = '', validado = false) {
  const nombre = String(nombreMediador || '').trim();
  if (!nombre) {
    mostrarNotificacion('Indica el nombre del mediador recomendado.', 'error');
    return null;
  }

  const item = {
    id: generarIdUnico('REF'),
    nombre,
    contacto: String(contacto || '').trim(),
    validado: Boolean(validado),
    creadoEn: ahoraISO()
  };

  AppState.referidosLista.push(item);
  recalcularConteoReferidosLocal();
  guardarEstadoLocal();
  apiCall('registrarReferido', item);
  renderizarReferidosUI();
  mostrarNotificacion(`Referido "${nombre}" agregado.`, 'success');
  return item;
}

function alternarValidacionReferido(referidoId) {
  const item = AppState.referidosLista.find((r) => r.id === referidoId);
  if (!item) return;
  item.validado = !item.validado;
  recalcularConteoReferidosLocal();
  guardarEstadoLocal();
  apiCall('actualizarReferido', item);
  renderizarReferidosUI();
}

function recalcularConteoReferidosLocal() {
  const validados = AppState.referidosLista.filter((r) => r.validado).length;
  AppState.sesion.referidosValidados = validados;
  const estado = calcularEstadoReferidos(validados);
  AppState.sesion.mesesExonerados = estado.mesesExonerados;
  actualizarBadgeLicenciaUI();
}

function renderizarReferidosUI() {
  const cont = document.getElementById('lista-referidos-mediador');
  if (!cont) return;

  const estado = calcularEstadoReferidos(AppState.sesion.referidosValidados);
  const encabezado = `
    <div class="resumen-referidos">
      <strong>Validados: ${estado.validados} / ${estado.meta}</strong> ·
      <span>Faltan ${estado.faltantesParaSiguiente} para +${APP_CONFIG.MESES_EXONERADOS_POR_META} meses exonerados</span> ·
      <span>Meses exonerados acumulados: <strong>${estado.mesesExonerados}</strong></span>
    </div>
  `;

  if (!AppState.referidosLista.length) {
    cont.innerHTML = `${encabezado}<p class="estado-vacio">Aún no has registrado mediadores recomendados.</p>`;
    return;
  }

  cont.innerHTML = encabezado + AppState.referidosLista.map((r) => `
    <div class="tarjeta-item" data-referido-id="${escapeHtml(r.id)}">
      <div class="tarjeta-cabecera">
        <strong>${escapeHtml(r.nombre)}</strong>
        <span class="badge-estado ${r.validado ? 'activo' : 'pendiente'}">${r.validado ? 'Validado' : 'Pendiente'}</span>
      </div>
      <div class="tarjeta-acciones">
        <button type="button" class="btn-secundario" onclick="alternarValidacionReferido('${escapeHtml(r.id)}')">
          ${r.validado ? 'Marcar pendiente' : 'Validar inscripción'}
        </button>
      </div>
    </div>
  `).join('');
}

// ============================================================================
// 7. REFRESCO GENERAL DE VISTA AL ACTUALIZAR DATOS
// ============================================================================
function refrescarVistasDepositoYTerceros() {
  renderizarCatalogoRubrosUI();
  renderizarProveedoresUI();
  renderizarClientesUI();
  renderizarAdscripcionesPendientesUI();
  renderizarCarritoPublicoUI();
  renderizarPedidosRemotosUI();
  renderizarDepositoUI();
  renderizarReferidosUI();
}

document.addEventListener('DOMContentLoaded', refrescarVistasDepositoYTerceros);
document.addEventListener('app:datos-actualizados', refrescarVistasDepositoYTerceros);
