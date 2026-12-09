/**
 * ============================================================================
 * OPERACIONES.JS — COMPRAS, VENTAS, PAGOS MULTIMÉTODO, GASTOS Y CIERRE DIARIO
 * ============================================================================
 */
'use strict';

// ============================================================================
// 1. CARRITO INTERNO DEL MEDIADOR (VENTAS / DESPACHOS MULTI-RUBRO)
// ============================================================================
function agregarItemCarritoInterno({ rubroId, cantidad, precioUnitUsd }) {
  const rubro = AppState.catalogoRubros.find((r) => r.id === rubroId);
  const cant = redondear2(cantidad);
  const precio = redondear2(precioUnitUsd !== undefined && precioUnitUsd !== '' ? precioUnitUsd : (rubro ? rubro.precioRefUsd : 0));

  if (!rubro || cant <= 0 || precio < 0) {
    mostrarNotificacion('Verifica el rubro, cantidad y precio unitario.', 'error');
    return null;
  }

  const existente = AppState.carritoInterno.find((i) => i.rubroId === rubro.id && i.precioUnitUsd === precio);
  if (existente) {
    existente.cantidad = redondear2(existente.cantidad + cant);
    existente.subtotalUsd = redondear2(existente.cantidad * existente.precioUnitUsd);
  } else {
    AppState.carritoInterno.push({
      id: generarIdUnico('LIN'),
      rubroId: rubro.id,
      nombreRubro: rubro.nombre,
      unidad: rubro.unidadVenta || rubro.unidadCompra || 'kg',
      cantidad: cant,
      precioUnitUsd: precio,
      subtotalUsd: redondear2(cant * precio)
    });
  }

  renderizarCarritoInternoUI();
  return AppState.carritoInterno;
}

function eliminarItemCarritoInterno(lineaId) {
  AppState.carritoInterno = AppState.carritoInterno.filter((i) => i.id !== lineaId);
  renderizarCarritoInternoUI();
}

function limpiarCarritoInterno() {
  AppState.carritoInterno = [];
  renderizarCarritoInternoUI();
}

function renderizarCarritoInternoUI() {
  const cont = document.getElementById('resumen-carrito-interno');
  if (!cont) return;

  if (!AppState.carritoInterno.length) {
    cont.innerHTML = '<p class="estado-vacio">Carrito interno vacío. Agrega rubros para armar el despacho.</p>';
    return;
  }

  const totalUsd = redondear2(AppState.carritoInterno.reduce((s, l) => s + l.subtotalUsd, 0));
  cont.innerHTML = `
    <ul class="lista-carrito">
      ${AppState.carritoInterno.map((l) => `
        <li>
          <span>${escapeHtml(l.nombreRubro)} — ${l.cantidad} ${escapeHtml(l.unidad)} × ${formatearUsd(l.precioUnitUsd)}</span>
          <strong>${formatearUsd(l.subtotalUsd)}</strong>
          <button type="button" class="btn-mini" onclick="eliminarItemCarritoInterno('${escapeHtml(l.id)}')">Quitar</button>
        </li>
      `).join('')}
    </ul>
    <div class="carrito-total">Total carrito: <strong>${formatearUsd(totalUsd)}</strong></div>
  `;
}

// ============================================================================
// 2. COMPRAS A PROVEEDORES (CON TASA CONGELADA INMUTABLE)
// ============================================================================
async function registrarCompra({
  proveedorId,
  rubroId,
  cantidad,
  montoTotal,
  moneda = 'USD',
  tasaNegociada,
  abonoInicial = 0,
  metodoAbono = 'efectivo_usd',
  referenciaAbono = '',
  archivoEvidencia = null,
  aColorEvidencia = false
}) {
  const proveedor = AppState.proveedores.find((p) => p.id === proveedorId);
  const rubro = AppState.catalogoRubros.find((r) => r.id === rubroId);
  const cant = redondear2(cantidad);
  const monto = redondear2(montoTotal);

  if (!proveedor || !rubro || cant <= 0 || monto <= 0) {
    mostrarNotificacion('Completa proveedor, rubro, cantidad y monto de compra.', 'error');
    return null;
  }

  const fin = prepararDatosMonetariosCongelados({
    montoOriginal: monto,
    monedaOriginal: moneda,
    tasaNegociada
  });

  let evidencia = null;
  if (archivoEvidencia) {
    evidencia = await comprimirImagenOperativa(archivoEvidencia, { aColor: aColorEvidencia });
  }

  const compraId = generarIdUnico('CMP');
  const abonoUsd = redondear2(abonoInicial);
  const saldoRestanteUsd = redondear2(Math.max(0, fin.equivalenteUsd - abonoUsd));

  const compra = {
    id: compraId,
    fecha: fechaHoyISO(),
    creadoEn: ahoraISO(),
    proveedorId: proveedor.id,
    proveedorNombre: proveedor.nombre,
    rubroId: rubro.id,
    nombreRubro: rubro.nombre,
    cantidad: cant,
    unidad: rubro.unidadCompra || 'kg',
    items: [{
      rubroId: rubro.id,
      nombreRubro: rubro.nombre,
      cantidad: cant,
      unidad: rubro.unidadCompra || 'kg',
      subtotalUsd: fin.equivalenteUsd
    }],
    montoOriginal: fin.montoOriginal,
    monedaOriginal: fin.monedaOriginal,
    tasaCongelada: fin.tasaCongelada,
    tasaBcvReferenciaMomento: fin.tasaBcvReferenciaMomento,
    totalUsd: fin.equivalenteUsd,
    totalBs: fin.equivalenteBs,
    pagadoUsd: abonoUsd,
    saldoPendienteUsd: saldoRestanteUsd,
    evidenciaModo: evidencia ? evidencia.modoColor : null,
    evidenciaBase64: evidencia ? evidencia.base64 : ''
  };

  AppState.compras.push(compra);

  // Si hubo abono inicial, se registra como movimiento único de pago (no se suma doble)
  if (abonoUsd > 0) {
    registrarMovimientoPago({
      tipo: 'pago_compra',
      referenciaOperacionId: compraId,
      contraparteTipo: 'proveedor',
      contraparteId: proveedor.id,
      contraparteNombre: proveedor.nombre,
      metodo: metodoAbono,
      monto: abonoUsd,
      moneda: 'USD',
      tasaNegociada: fin.tasaCongelada,
      referencia: referenciaAbono || `Abono inicial ${compraId}`,
      actualizarSaldoContraparte: false
    });
  }

  proveedor.saldoPendienteUsd = redondear2((proveedor.saldoPendienteUsd || 0) + saldoRestanteUsd);

  guardarEstadoLocal();
  await apiCall('registrarCompra', compra);
  refrescarVistasOperaciones();
  mostrarNotificacion(`Compra ${compraId} registrada (${formatearUsd(fin.equivalenteUsd)}).`, 'success');
  return compra;
}

// ============================================================================
// 3. VENTAS / DESPACHOS (CON SOPORTE DE CARRITO INTERNO Y TASA CONGELADA)
// ============================================================================
async function registrarVenta({
  clienteId,
  rubroId = '',
  cantidad = 0,
  precioUnitUsd = 0,
  usarCarritoInterno = false,
  moneda = 'USD',
  tasaNegociada,
  abonoInicial = 0,
  metodoAbono = 'pago_movil',
  referenciaAbono = '',
  archivoEvidencia = null,
  aColorEvidencia = false
}) {
  const cliente = AppState.clientes.find((c) => c.id === clienteId);
  if (!cliente) {
    mostrarNotificacion('Selecciona un cliente válido para la venta.', 'error');
    return null;
  }

  let items = [];
  let totalUsdCalculado = 0;

  if (usarCarritoInterno && AppState.carritoInterno.length > 0) {
    items = AppState.carritoInterno.map((l) => ({ ...l }));
    totalUsdCalculado = redondear2(items.reduce((s, i) => s + i.subtotalUsd, 0));
  } else {
    const rubro = AppState.catalogoRubros.find((r) => r.id === rubroId);
    const cant = redondear2(cantidad);
    const unitUsd = redondear2(precioUnitUsd || (rubro ? rubro.precioRefUsd : 0));
    if (!rubro || cant <= 0 || unitUsd <= 0) {
      mostrarNotificacion('Indica el rubro, cantidad y precio unitario, o carga ítems al carrito.', 'error');
      return null;
    }
    const sub = redondear2(cant * unitUsd);
    items = [{
      id: generarIdUnico('LIN'),
      rubroId: rubro.id,
      nombreRubro: rubro.nombre,
      unidad: rubro.unidadVenta || 'kg',
      cantidad: cant,
      precioUnitUsd: unitUsd,
      subtotalUsd: sub
    }];
    totalUsdCalculado = sub;
  }

  const fin = prepararDatosMonetariosCongelados({
    montoOriginal: moneda === 'VES' && finTasaValida(tasaNegociada)
      ? redondear2(totalUsdCalculado * Number(tasaNegociada))
      : totalUsdCalculado,
    monedaOriginal: moneda === 'VES' ? 'VES' : 'USD',
    tasaNegociada
  });

  let evidencia = null;
  if (archivoEvidencia) {
    evidencia = await comprimirImagenOperativa(archivoEvidencia, { aColor: aColorEvidencia });
  }

  const ventaId = generarIdUnico('VNT');
  const abonoUsd = redondear2(abonoInicial);
  const saldoRestanteUsd = redondear2(Math.max(0, fin.equivalenteUsd - abonoUsd));

  const venta = {
    id: ventaId,
    fecha: fechaHoyISO(),
    creadoEn: ahoraISO(),
    clienteId: cliente.id,
    clienteNombre: cliente.nombre,
    items,
    montoOriginal: fin.montoOriginal,
    monedaOriginal: fin.monedaOriginal,
    tasaCongelada: fin.tasaCongelada,
    tasaBcvReferenciaMomento: fin.tasaBcvReferenciaMomento,
    totalUsd: fin.equivalenteUsd,
    totalBs: fin.equivalenteBs,
    cobradoUsd: abonoUsd,
    saldoPendienteUsd: saldoRestanteUsd,
    evidenciaModo: evidencia ? evidencia.modoColor : null,
    evidenciaBase64: evidencia ? evidencia.base64 : ''
  };

  AppState.ventas.push(venta);

  if (abonoUsd > 0) {
    registrarMovimientoPago({
      tipo: 'cobro_venta',
      referenciaOperacionId: ventaId,
      contraparteTipo: 'cliente',
      contraparteId: cliente.id,
      contraparteNombre: cliente.nombre,
      metodo: metodoAbono,
      monto: abonoUsd,
      moneda: 'USD',
      tasaNegociada: fin.tasaCongelada,
      referencia: referenciaAbono || `Abono inicial ${ventaId}`,
      actualizarSaldoContraparte: false
    });
  }

  cliente.saldoPendienteUsd = redondear2((cliente.saldoPendienteUsd || 0) + saldoRestanteUsd);

  if (usarCarritoInterno) {
    limpiarCarritoInterno();
  }

  guardarEstadoLocal();
  await apiCall('registrarVenta', venta);
  refrescarVistasOperaciones();
  mostrarNotificacion(`Venta ${ventaId} registrada (${formatearUsd(fin.equivalenteUsd)}).`, 'success');
  return venta;
}

function finTasaValida(t) {
  return Number.isFinite(Number(t)) && Number(t) > 0;
}

// ============================================================================
// 4. PAGOS Y ABONOS MULTIMÉTODO (PAGO MÓVIL, BINANCE, EFECTIVO, TRANSFERENCIA)
// ============================================================================
function registrarMovimientoPago({
  tipo = 'cobro_venta', // 'cobro_venta' | 'pago_compra'
  referenciaOperacionId = '',
  contraparteTipo = 'cliente',
  contraparteId = '',
  contraparteNombre = '',
  metodo = 'pago_movil',
  monto,
  moneda = 'USD',
  tasaNegociada,
  referencia = '',
  actualizarSaldoContraparte = true
}) {
  const m = redondear2(monto);
  if (m <= 0) {
    mostrarNotificacion('El monto del pago o abono debe ser mayor a 0.', 'error');
    return null;
  }

  const metodoObj = APP_CONFIG.METODOS_PAGO.find((x) => x.id === metodo) || APP_CONFIG.METODOS_PAGO[0];
  const fin = prepararDatosMonetariosCongelados({
    montoOriginal: m,
    monedaOriginal: moneda,
    tasaNegociada
  });

  const mov = {
    id: generarIdUnico('PAG'),
    fecha: fechaHoyISO(),
    creadoEn: ahoraISO(),
    tipo,
    referenciaOperacionId,
    contraparteTipo,
    contraparteId,
    contraparteNombre,
    metodoId: metodoObj.id,
    metodoEtiqueta: metodoObj.etiqueta,
    montoOriginal: fin.montoOriginal,
    monedaOriginal: fin.monedaOriginal,
    tasaCongelada: fin.tasaCongelada,
    equivalenteUsd: fin.equivalenteUsd,
    equivalenteBs: fin.equivalenteBs,
    referencia: String(referencia || '').trim()
  };

  AppState.pagosMovimientos.push(mov);

  // Actualizar operación vinculada si existe
  if (referenciaOperacionId) {
    if (tipo === 'cobro_venta') {
      const v = AppState.ventas.find((x) => x.id === referenciaOperacionId);
      if (v) {
        v.cobradoUsd = redondear2((v.cobradoUsd || 0) + fin.equivalenteUsd);
        v.saldoPendienteUsd = redondear2(Math.max(0, v.totalUsd - v.cobradoUsd));
      }
    } else if (tipo === 'pago_compra') {
      const c = AppState.compras.find((x) => x.id === referenciaOperacionId);
      if (c) {
        c.pagadoUsd = redondear2((c.pagadoUsd || 0) + fin.equivalenteUsd);
        c.saldoPendienteUsd = redondear2(Math.max(0, c.totalUsd - c.pagadoUsd));
      }
    }
  }

  if (actualizarSaldoContraparte && contraparteId) {
    if (contraparteTipo === 'cliente') {
      const cli = AppState.clientes.find((x) => x.id === contraparteId);
      if (cli) cli.saldoPendienteUsd = redondear2(Math.max(0, (cli.saldoPendienteUsd || 0) - fin.equivalenteUsd));
    } else if (contraparteTipo === 'proveedor') {
      const prv = AppState.proveedores.find((x) => x.id === contraparteId);
      if (prv) prv.saldoPendienteUsd = redondear2(Math.max(0, (prv.saldoPendienteUsd || 0) - fin.equivalenteUsd));
    }
  }

  guardarEstadoLocal();
  apiCall('registrarPagoMovimiento', mov);
  renderizarPagosMovimientosUI();
  mostrarNotificacion(`${metodoObj.etiqueta} registrado (${formatearUsd(fin.equivalenteUsd)}).`, 'success');
  return mov;
}

function renderizarPagosMovimientosUI() {
  const cont = document.getElementById('lista-pagos-movimientos');
  if (!cont) return;

  if (!AppState.pagosMovimientos.length) {
    cont.innerHTML = '<p class="estado-vacio">No hay pagos o abonos registrados.</p>';
    return;
  }

  cont.innerHTML = AppState.pagosMovimientos.slice().reverse().map((p) => `
    <div class="tarjeta-item" data-pago-id="${escapeHtml(p.id)}">
      <div class="tarjeta-cabecera">
        <strong>${escapeHtml(p.metodoEtiqueta)} · ${p.tipo === 'cobro_venta' ? 'Cobro' : 'Pago'}</strong>
        <strong>${formatearUsd(p.equivalenteUsd)}</strong>
      </div>
      <div class="tarjeta-meta">
        <span>${p.monedaOriginal === 'VES' ? formatearBs(p.montoOriginal) : formatearUsd(p.montoOriginal)}</span>
        <span>Tasa: ${p.tasaCongelada > 0 ? formatearBs(p.tasaCongelada) : 'N/A'}</span>
        ${p.referencia ? `<span>Ref: ${escapeHtml(p.referencia)}</span>` : ''}
      </div>
    </div>
  `).join('');
}

// ============================================================================
// 5. GASTOS, RECLAMOS, VEHÍCULOS Y CHAT
// ============================================================================
function registrarGastoOperativo({ concepto, monto, moneda = 'USD', tasaNegociada, categoria = 'Ruta' }) {
  const desc = String(concepto || '').trim();
  const m = redondear2(monto);
  if (!desc || m <= 0) {
    mostrarNotificacion('Indica el concepto y monto del gasto.', 'error');
    return null;
  }

  const fin = prepararDatosMonetariosCongelados({
    montoOriginal: m,
    monedaOriginal: moneda,
    tasaNegociada
  });

  const gasto = {
    id: generarIdUnico('GST'),
    fecha: fechaHoyISO(),
    creadoEn: ahoraISO(),
    concepto: desc,
    categoria,
    montoOriginal: fin.montoOriginal,
    monedaOriginal: fin.monedaOriginal,
    tasaCongelada: fin.tasaCongelada,
    equivalenteUsd: fin.equivalenteUsd,
    equivalenteBs: fin.equivalenteBs
  };

  AppState.gastos.push(gasto);
  guardarEstadoLocal();
  apiCall('registrarGasto', gasto);
  renderizarGastosUI();
  mostrarNotificacion(`Gasto "${desc}" registrado.`, 'success');
  return gasto;
}

function registrarReclamo({ tipo = 'calidad', referenciaId = '', detalle = '' }) {
  const texto = String(detalle || '').trim();
  if (!texto) {
    mostrarNotificacion('Describe el detalle del reclamo.', 'error');
    return null;
  }

  const rec = {
    id: generarIdUnico('RCL'),
    fecha: fechaHoyISO(),
    tipo,
    referenciaId: String(referenciaId || '').trim(),
    detalle: texto,
    estado: 'abierto'
  };

  AppState.reclamos.push(rec);
  guardarEstadoLocal();
  apiCall('registrarReclamo', rec);
  renderizarReclamosUI();
  mostrarNotificacion('Reclamo registrado.', 'info');
  return rec;
}

function guardarVehiculo({ nombre, placa, capacidadKg = 0, consumoKmLitro = 0, costoCombustiblePorKmUsd = 0 }) {
  const nom = String(nombre || '').trim();
  if (!nom) {
    mostrarNotificacion('Indica el nombre o identificación del vehículo.', 'error');
    return null;
  }

  const veh = {
    id: generarIdUnico('VEH'),
    nombre: nom,
    placa: String(placa || '').trim().toUpperCase(),
    capacidadKg: redondear2(capacidadKg),
    consumoKmLitro: redondear2(consumoKmLitro),
    costoCombustiblePorKmUsd: redondear2(costoCombustiblePorKmUsd),
    activo: true
  };

  AppState.vehiculos.push(veh);
  guardarEstadoLocal();
  apiCall('guardarVehiculo', veh);
  renderizarVehiculosUI();
  mostrarNotificacion(`Vehículo "${nom}" guardado.`, 'success');
  return veh;
}

function enviarMensajeChat(texto) {
  const msg = String(texto || '').trim();
  if (!msg) return null;

  const entrada = {
    id: generarIdUnico('MSG'),
    autor: AppState.sesion.nombre || AppState.sesion.usuarioId || 'Mediador',
    texto: msg,
    enviadoEn: ahoraISO()
  };

  AppState.chatMensajes.push(entrada);
  guardarEstadoLocal();
  apiCall('enviarMensajeChat', entrada);
  renderizarChatUI();
  return entrada;
}

function renderizarGastosUI() {
  const cont = document.getElementById('lista-gastos');
  if (!cont) return;
  if (!AppState.gastos.length) {
    cont.innerHTML = '<p class="estado-vacio">No hay gastos registrados.</p>';
    return;
  }
  cont.innerHTML = AppState.gastos.slice().reverse().map((g) => `
    <div class="tarjeta-item">
      <div class="tarjeta-cabecera">
        <strong>${escapeHtml(g.concepto)}</strong>
        <strong>${formatearUsd(g.equivalenteUsd)}</strong>
      </div>
      <div class="tarjeta-meta">
        <span>${escapeHtml(g.categoria)}</span>
        <span>${g.monedaOriginal === 'VES' ? formatearBs(g.montoOriginal) : formatearUsd(g.montoOriginal)}</span>
      </div>
    </div>
  `).join('');
}

function renderizarReclamosUI() {
  const cont = document.getElementById('lista-reclamos');
  if (!cont) return;
  if (!AppState.reclamos.length) {
    cont.innerHTML = '<p class="estado-vacio">Sin reclamos registrados.</p>';
    return;
  }
  cont.innerHTML = AppState.reclamos.slice().reverse().map((r) => `
    <div class="tarjeta-item">
      <div class="tarjeta-cabecera">
        <strong>${escapeHtml(r.tipo)}</strong>
        <span class="badge-estado pendiente">${escapeHtml(r.estado)}</span>
      </div>
      <div class="tarjeta-detalle">${escapeHtml(r.detalle)}</div>
    </div>
  `).join('');
}

function renderizarVehiculosUI() {
  const cont = document.getElementById('lista-vehiculos');
  if (!cont) return;
  if (!AppState.vehiculos.length) {
    cont.innerHTML = '<p class="estado-vacio">No hay vehículos registrados.</p>';
    return;
  }
  cont.innerHTML = AppState.vehiculos.map((v) => `
    <div class="tarjeta-item">
      <div class="tarjeta-cabecera">
        <strong>${escapeHtml(v.nombre)}</strong>
        <span>${escapeHtml(v.placa || 'Sin placa')}</span>
      </div>
      <div class="tarjeta-meta">
        <span>Capacidad: ${v.capacidadKg} kg</span>
        <span>Costo/km: ${formatearUsd(v.costoCombustiblePorKmUsd)}</span>
      </div>
    </div>
  `).join('');
}

function renderizarChatUI() {
  const cont = document.getElementById('lista-chat-mensajes');
  if (!cont) return;
  if (!AppState.chatMensajes.length) {
    cont.innerHTML = '<p class="estado-vacio">Sin mensajes aún.</p>';
    return;
  }
  cont.innerHTML = AppState.chatMensajes.map((m) => `
    <div class="mensaje-chat">
      <strong>${escapeHtml(m.autor)}:</strong> <span>${escapeHtml(m.texto)}</span>
    </div>
  `).join('');
}

// ============================================================================
// 6. CIERRE DE JORNADA Y RECIBOS POR WHATSAPP (100% GRATUITO)
// ============================================================================
function generarResumenCierreJornada(fechaIso = fechaHoyISO()) {
  const ventasDia = AppState.ventas.filter((v) => v.fecha === fechaIso);
  const comprasDia = AppState.compras.filter((c) => c.fecha === fechaIso);
  const gastosDia = AppState.gastos.filter((g) => g.fecha === fechaIso);
  const pagosDia = AppState.pagosMovimientos.filter((p) => p.fecha === fechaIso);

  const porMetodoUsd = {};
  APP_CONFIG.METODOS_PAGO.forEach((m) => {
    porMetodoUsd[m.id] = { etiqueta: m.etiqueta, cobradoUsd: 0, pagadoUsd: 0 };
  });

  pagosDia.forEach((p) => {
    if (!porMetodoUsd[p.metodoId]) {
      porMetodoUsd[p.metodoId] = { etiqueta: p.metodoEtiqueta || p.metodoId, cobradoUsd: 0, pagadoUsd: 0 };
    }
    if (p.tipo === 'cobro_venta') {
      porMetodoUsd[p.metodoId].cobradoUsd = redondear2(porMetodoUsd[p.metodoId].cobradoUsd + p.equivalenteUsd);
    } else if (p.tipo === 'pago_compra') {
      porMetodoUsd[p.metodoId].pagadoUsd = redondear2(porMetodoUsd[p.metodoId].pagadoUsd + p.equivalenteUsd);
    }
  });

  const totalVentasUsd = redondear2(ventasDia.reduce((s, v) => s + v.totalUsd, 0));
  const totalComprasUsd = redondear2(comprasDia.reduce((s, c) => s + c.totalUsd, 0));
  const totalGastosUsd = redondear2(gastosDia.reduce((s, g) => s + g.equivalenteUsd, 0));
  const totalCobradoUsd = redondear2(Object.values(porMetodoUsd).reduce((s, x) => s + x.cobradoUsd, 0));
  const totalPagadoProveedoresUsd = redondear2(Object.values(porMetodoUsd).reduce((s, x) => s + x.pagadoUsd, 0));

  return {
    fecha: fechaIso,
    cantidadVentas: ventasDia.length,
    cantidadCompras: comprasDia.length,
    totalVentasUsd,
    totalComprasUsd,
    totalGastosUsd,
    totalCobradoUsd,
    totalPagadoProveedoresUsd,
    flujoNetoCajaUsd: redondear2(totalCobradoUsd - totalPagadoProveedoresUsd - totalGastosUsd),
    porMetodoUsd
  };
}

function compartirReciboVentaWhatsApp(ventaId) {
  const v = AppState.ventas.find((x) => x.id === ventaId);
  if (!v) return;

  const lineas = (v.items || [])
    .map((i) => `• ${i.nombreRubro}: ${i.cantidad} ${i.unidad} (${formatearUsd(i.subtotalUsd)})`)
    .join('\n');

  const mensaje = [
    `*${AppState.perfilComercial.nombreComercio}*`,
    `Recibo de despacho: *${v.id}* (${v.fecha})`,
    `Cliente: ${v.clienteNombre}`,
    lineas,
    `Total: *${formatearUsd(v.totalUsd)}*`,
    v.tasaCongelada > 0 ? `Tasa aplicada: ${formatearBs(v.tasaCongelada)}` : '',
    `Abonado: ${formatearUsd(v.cobradoUsd)} | Saldo: ${formatearUsd(v.saldoPendienteUsd)}`
  ].filter(Boolean).join('\n');

  const url = `https://wa.me/?text=${encodeURIComponent(mensaje)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

function refrescarVistasOperaciones() {
  renderizarCarritoInternoUI();
  renderizarPagosMovimientosUI();
  renderizarGastosUI();
  renderizarReclamosUI();
  renderizarVehiculosUI();
  renderizarChatUI();
}

document.addEventListener('DOMContentLoaded', refrescarVistasOperaciones);
document.addEventListener('app:datos-actualizados', refrescarVistasOperaciones);
