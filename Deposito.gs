/**
 * ============================================================================
 * DEPOSITO.GS — APROBACIÓN DE ADSCRIPCIONES, REFERIDOS Y CONSOLIDADO DE STOCK
 * ============================================================================
 */

function accionAprobarAdscripcion(data) {
  const solicitudId = String(data.solicitudId || '').trim();
  if (!solicitudId) {
    return { ok: false, error: 'Falta solicitudId para aprobar adscripción.' };
  }

  const pendientes = leerHojaComoObjetos(CONFIG_BACKEND.HOJAS.ADSCRIPCIONES);
  const sol = pendientes.find((a) => String(a.id).trim() === solicitudId);
  if (!sol) {
    return { ok: false, error: 'Solicitud no encontrada.' };
  }

  const cliente = {
    id: String(data.clienteId || '').trim() || `CLI-${Date.now().toString(36).toUpperCase()}`,
    nombre: sol.nombre || '',
    cedula: sol.cedula || '',
    telefono: sol.telefono || '',
    zona: sol.zona || '',
    lat: sol.lat || '',
    lng: sol.lng || '',
    modalidadCompra: sol.modalidadCompra || 'piezas',
    rubrosInteres: sol.rubrosInteres || [],
    pin: String(data.pin || '').trim() || String(Math.floor(1000 + Math.random() * 9000)),
    saldoPendienteUsd: 0,
    activo: true,
    creadoEn: new Date().toISOString()
  };

  upsertEntidadIdempotente(CONFIG_BACKEND.HOJAS.CLIENTES, cliente);
  eliminarFilaPorId(CONFIG_BACKEND.HOJAS.ADSCRIPCIONES, solicitudId);

  return { ok: true, cliente };
}

function accionRechazarAdscripcion(data) {
  const solicitudId = String(data.solicitudId || '').trim();
  if (!solicitudId) {
    return { ok: false, error: 'Falta solicitudId para rechazar.' };
  }
  eliminarFilaPorId(CONFIG_BACKEND.HOJAS.ADSCRIPCIONES, solicitudId);
  return { ok: true, eliminadaId: solicitudId };
}

function accionRegistrarReferido(data) {
  const res = insertarEntidadIdempotente(CONFIG_BACKEND.HOJAS.REFERIDOS, data);
  return { ...res, resumenReferidos: calcularResumenReferidosBackend() };
}

function accionActualizarReferido(data) {
  const res = upsertEntidadIdempotente(CONFIG_BACKEND.HOJAS.REFERIDOS, data);
  return { ...res, resumenReferidos: calcularResumenReferidosBackend() };
}

function calcularResumenReferidosBackend() {
  const lista = leerHojaComoObjetos(CONFIG_BACKEND.HOJAS.REFERIDOS);
  const validados = lista.filter((r) => String(r.validado) === 'true' || r.validado === true).length;
  const ciclos = Math.floor(validados / CONFIG_BACKEND.META_REFERIDOS_EXONERACION);
  return {
    validados,
    meta: CONFIG_BACKEND.META_REFERIDOS_EXONERACION,
    mesesExonerados: ciclos * CONFIG_BACKEND.MESES_EXONERADOS_POR_META
  };
}
