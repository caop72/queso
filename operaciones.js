/**
 * ============================================================================
 * SISTEMA DE GESTIÓN PARA MEDIADOR DE QUESO ARTESANAL (GUÁRICO)
 * ARCHIVO 4: operaciones.js (Formularios, Evidencias, OD, Chat y Bloqueos)
 * ============================================================================
 */

const EstadoOperaciones = {
  gpsCompra: { lat: '', lng: '' }
};

document.addEventListener('DOMContentLoaded', () => {
  configurarPreviewsMoneda();
  configurarCapturaGPSCompra();
  configurarFormularioCompra();
  configurarFormularioMerma();
  configurarFormularioVenta();
  configurarFormularioGasto();
  configurarFormularioAbono();
  configurarFormularioSolicitud();
  configurarFormularioReclamo();
  configurarFormularioIncidenteVehiculo();
  configurarFormularioUsuario();
  configurarChat();
});

/* ============================================================================
   UTILIDADES DE IMAGEN BASE64 Y CONVERSIÓN EN VIVO
   ============================================================================ */

function archivoABase64(fileInput) {
  return new Promise((resolve) => {
    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
      resolve('');
      return;
    }
    const archivo = fileInput.files[0];
    const lector = new FileReader();
    lector.onload = () => resolve(lector.result);
    lector.onerror = () => resolve('');
    lector.readAsDataURL(archivo);
  });
}

function configurarPreviewsMoneda() {
  ['compra-kilos', 'compra-precio', 'compra-moneda'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', actualizarPreviewsMoneda);
    if (el) el.addEventListener('change', actualizarPreviewsMoneda);
  });

  ['venta-kilos', 'venta-precio', 'venta-moneda'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', actualizarPreviewsMoneda);
    if (el) el.addEventListener('change', actualizarPreviewsMoneda);
  });
}

function actualizarPreviewsMoneda() {
  const cKg = Number(document.getElementById('compra-kilos')?.value) || 0;
  const cPr = Number(document.getElementById('compra-precio')?.value) || 0;
  const cMon = document.getElementById('compra-moneda')?.value || 'USD';
  const cTotalUsd = convertirAUSD(cKg * cPr, cMon, EstadoApp.tasaDia);
  const cPrev = document.getElementById('compra-preview-usd');
  if (cPrev) {
    cPrev.textContent = `Total estimado: ${formatearUSD(cTotalUsd)} (Tasa: ${EstadoApp.tasaDia} Bs/USD)`;
  }

  const vKg = Number(document.getElementById('venta-kilos')?.value) || 0;
  const vPr = Number(document.getElementById('venta-precio')?.value) || 0;
  const vMon = document.getElementById('venta-moneda')?.value || 'USD';
  const vTotalUsd = convertirAUSD(vKg * vPr, vMon, EstadoApp.tasaDia);
  const vPrev = document.getElementById('venta-preview-usd');
  if (vPrev) {
    vPrev.textContent = `Total estimado: ${formatearUSD(vTotalUsd)} (Tasa: ${EstadoApp.tasaDia} Bs/USD)`;
  }
}

function configurarCapturaGPSCompra() {
  const btn = document.getElementById('btn-capturar-gps-compra');
  const estado = document.getElementById('compra-gps-estado');
  if (!btn || !estado) return;

  btn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      estado.textContent = 'Geolocalización no soportada en este equipo.';
      return;
    }
    estado.textContent = 'Obteniendo ubicación GPS...';
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        EstadoOperaciones.gpsCompra.lat = pos.coords.latitude.toFixed(6);
        EstadoOperaciones.gpsCompra.lng = pos.coords.longitude.toFixed(6);
        estado.textContent = `GPS listo: ${EstadoOperaciones.gpsCompra.lat}, ${EstadoOperaciones.gpsCompra.lng}`;
      },
      (err) => {
        estado.textContent = `No se pudo obtener GPS (${err.message}). Puedes guardar igual.`;
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}

/* ============================================================================
   COMPRAS Y MERMAS
   ============================================================================ */

function configurarFormularioCompra() {
  const form = document.getElementById('form-compra');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fotoLote = await archivoABase64(document.getElementById('compra-foto-lote'));
    const fotoFactura = await archivoABase64(document.getElementById('compra-foto-factura'));

    const payload = {
      action: 'registrarCompra',
      ...obtenerCredencialesActivas(),
      datos: {
        fecha_hora: new Date().toISOString(),
        nombre_productor: document.getElementById('compra-productor').value.trim(),
        variedad: document.getElementById('compra-variedad').value.trim(),
        kilos: Number(document.getElementById('compra-kilos').value),
        precio_unitario: Number(document.getElementById('compra-precio').value),
        moneda: document.getElementById('compra-moneda').value,
        tasa_cambio: EstadoApp.tasaDia,
        monto_pagado_usd: Number(document.getElementById('compra-pagado-usd').value) || 0,
        foto_lote: fotoLote,
        foto_factura: fotoFactura,
        lat: EstadoOperaciones.gpsCompra.lat,
        lng: EstadoOperaciones.gpsCompra.lng,
        notas: document.getElementById('compra-notas').value.trim()
      }
    };

    try {
      const res = await llamarBackendPOST(payload);
      if (res.status === 'ok') {
        alert(`Compra guardada (${res.id_compra}) por ${formatearUSD(res.total_usd)}.`);
        form.reset();
        document.getElementById('compra-variedad').value = 'Llanero';
        EstadoOperaciones.gpsCompra = { lat: '', lng: '' };
        document.getElementById('compra-gps-estado').textContent = 'Sin GPS capturado aún';
        actualizarPreviewsMoneda();
        cargarDatosDePestana('compras');
      } else {
        alert(res.mensaje || 'No se pudo guardar la compra.');
      }
    } catch (err) {
      alert('Error al guardar compra: ' + err.message);
    }
  });
}

function configurarFormularioMerma() {
  const form = document.getElementById('form-merma');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      action: 'registrarMerma',
      ...obtenerCredencialesActivas(),
      datos: {
        fecha_hora: new Date().toISOString(),
        variedad: document.getElementById('merma-variedad').value.trim(),
        kilos_merma: Number(document.getElementById('merma-kilos').value),
        motivo: document.getElementById('merma-motivo').value
      }
    };

    try {
      const res = await llamarBackendPOST(payload);
      if (res.status === 'ok') {
        alert(`Merma registrada (${res.id_merma}) · Costo estimado: ${formatearUSD(res.costo_estimado_usd)}.`);
        form.reset();
        document.getElementById('merma-variedad').value = 'Llanero';
        cargarDatosDePestana('compras');
      } else {
        alert(res.mensaje || 'No se pudo registrar la merma.');
      }
    } catch (err) {
      alert('Error al registrar merma: ' + err.message);
    }
  });
}

function renderizarCompras(lista) {
  const cont = document.getElementById('lista-compras');
  if (!cont) return;
  if (!Array.isArray(lista) || lista.length === 0) {
    cont.innerHTML = '<p>Aún no hay compras registradas.</p>';
    return;
  }

  cont.innerHTML = lista.slice().reverse().map((c) => `
    <article class="item-tarjeta">
      <div class="item-cabecera">
        <strong>${c.id_compra} · ${c.nombre_productor || 'Productor'}</strong>
        <span class="badge badge-amarillo">${c.variedad} · ${c.kilos} kg</span>
      </div>
      <p>Total: <strong>${formatearUSD(c.total_usd)}</strong> (${c.moneda} ${c.total_moneda}) · Estado pago: <span class="badge badge-azul">${c.estado_pago}</span></p>
      <p><small>Abonado: ${formatearUSD(c.monto_pagado_usd)} · GPS: ${c.lat && c.lng ? `${c.lat}, ${c.lng}` : 'No registrado'}</small></p>
    </article>
  `).join('');
}

/* ============================================================================
   VENTAS Y ÓRDENES DE DESPACHO
   ============================================================================ */

function configurarFormularioVenta() {
  const form = document.getElementById('form-venta');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fotoFactura = await archivoABase64(document.getElementById('venta-foto-factura'));

    const payload = {
      action: 'registrarVentaYDespacho',
      ...obtenerCredencialesActivas(),
      datos: {
        fecha_hora: new Date().toISOString(),
        nombre_comprador: document.getElementById('venta-comprador').value.trim(),
        id_orden_despacho: document.getElementById('venta-od').value.trim(),
        variedad: document.getElementById('venta-variedad').value.trim(),
        kilos: Number(document.getElementById('venta-kilos').value),
        precio_unitario: Number(document.getElementById('venta-precio').value),
        moneda: document.getElementById('venta-moneda').value,
        tasa_cambio: EstadoApp.tasaDia,
        monto_cobrado_usd: Number(document.getElementById('venta-cobrado-usd').value) || 0,
        foto_factura: fotoFactura
      }
    };

    try {
      const res = await llamarBackendPOST(payload);
      if (res.status === 'ok') {
        alert(`Venta registrada (${res.id_venta}) · Orden de Despacho: ${res.id_orden_despacho} · Total: ${formatearUSD(res.total_usd)}.`);
        form.reset();
        document.getElementById('venta-variedad').value = 'Llanero';
        actualizarPreviewsMoneda();
        cargarDatosDePestana('ventas-rutas');
      } else {
        alert(res.mensaje || 'No se pudo registrar la venta.');
      }
    } catch (err) {
      alert('Error al guardar venta: ' + err.message);
    }
  });
}

function renderizarVentas(lista) {
  const cont = document.getElementById('lista-ventas');
  if (!cont) return;
  if (!Array.isArray(lista) || lista.length === 0) {
    cont.innerHTML = '<p>Aún no hay ventas registradas.</p>';
    return;
  }

  cont.innerHTML = lista.slice().reverse().map((v) => `
    <article class="item-tarjeta">
      <div class="item-cabecera">
        <strong>OD: ${v.id_orden_despacho} · ${v.nombre_comprador || 'Comprador'}</strong>
        <span class="badge badge-verde">${v.variedad} · ${v.kilos} kg</span>
      </div>
      <p>Total: <strong>${formatearUSD(v.total_usd)}</strong> · Ganancia bruta est.: <strong>${formatearUSD(v.ganancia_bruta_usd)}</strong> · Cobro: <span class="badge badge-azul">${v.estado_cobro}</span></p>
    </article>
  `).join('');
}

/* ============================================================================
   GASTOS Y ABONOS
   ============================================================================ */

function configurarFormularioGasto() {
  const form = document.getElementById('form-gasto');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fotoFactura = await archivoABase64(document.getElementById('gasto-foto-factura'));

    const payload = {
      action: 'registrarGasto',
      ...obtenerCredencialesActivas(),
      datos: {
        fecha_hora: new Date().toISOString(),
        categoria: document.getElementById('gasto-categoria').value,
        monto_moneda: Number(document.getElementById('gasto-monto').value),
        moneda: document.getElementById('gasto-moneda').value,
        tasa_cambio: EstadoApp.tasaDia,
        descripcion: document.getElementById('gasto-descripcion').value.trim(),
        foto_factura: fotoFactura
      }
    };

    try {
      const res = await llamarBackendPOST(payload);
      if (res.status === 'ok') {
        alert(`Gasto guardado (${res.id_gasto}) por ${formatearUSD(res.monto_usd)}.`);
        form.reset();
        cargarDatosDePestana('gastos');
      } else {
        alert(res.mensaje || 'No se pudo guardar el gasto.');
      }
    } catch (err) {
      alert('Error al guardar gasto: ' + err.message);
    }
  });
}

function renderizarGastos(lista) {
  const cont = document.getElementById('lista-gastos');
  if (!cont) return;
  if (!Array.isArray(lista) || lista.length === 0) {
    cont.innerHTML = '<p>Aún no hay gastos registrados.</p>';
    return;
  }

  cont.innerHTML = lista.slice().reverse().map((g) => `
    <article class="item-tarjeta">
      <div class="item-cabecera">
        <strong>${g.categoria} · ${g.descripcion}</strong>
        <span class="badge badge-rojo">${formatearUSD(g.monto_usd)}</span>
      </div>
      <p><small>Registrado como ${g.moneda} ${g.monto_moneda} (Tasa ${g.tasa_cambio}) · ID: ${g.id_gasto}</small></p>
    </article>
  `).join('');
}

function configurarFormularioAbono() {
  const form = document.getElementById('form-abono');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      action: 'registrarAbono',
      ...obtenerCredencialesActivas(),
      datos: {
        fecha_hora: new Date().toISOString(),
        tipo_movimiento: document.getElementById('abono-tipo').value,
        id_operacion: document.getElementById('abono-id-op').value.trim(),
        monto_moneda: Number(document.getElementById('abono-monto').value),
        moneda: document.getElementById('abono-moneda').value,
        tasa_cambio: EstadoApp.tasaDia
      }
    };

    try {
      const res = await llamarBackendPOST(payload);
      if (res.status === 'ok') {
        alert(`Abono registrado (${res.id_abono}) por ${formatearUSD(res.monto_usd)}.`);
        form.reset();
        cargarDatosDePestana('contabilidad');
      } else {
        alert(res.mensaje || 'No se pudo registrar el abono.');
      }
    } catch (err) {
      alert('Error al registrar abono: ' + err.message);
    }
  });
}

/* ============================================================================
   OFERTAS, PEDIDOS, RECLAMOS Y VEHÍCULOS
   ============================================================================ */

function configurarFormularioSolicitud() {
  const form = document.getElementById('form-solicitud');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      action: 'publicarOfertaPedido',
      ...obtenerCredencialesActivas(),
      datos: {
        tipo_solicitud: document.getElementById('sol-tipo').value,
        variedad: document.getElementById('sol-variedad').value.trim(),
        kilos_solicitados: Number(document.getElementById('sol-kilos').value)
      }
    };

    try {
      const res = await llamarBackendPOST(payload);
      if (res.status === 'ok') {
        alert(`Solicitud enviada (${res.id_solicitud}).`);
        form.reset();
        document.getElementById('sol-variedad').value = 'Llanero';
        cargarDatosDePestana('solicitudes');
      } else {
        alert(res.mensaje || 'No se pudo enviar la solicitud.');
      }
    } catch (err) {
      alert('Error al enviar solicitud: ' + err.message);
    }
  });
}

function renderizarSolicitudes(lista) {
  const cont = document.getElementById('lista-solicitudes');
  if (!cont) return;
  if (!Array.isArray(lista) || lista.length === 0) {
    cont.innerHTML = '<p>No hay ofertas ni pedidos registrados.</p>';
    return;
  }

  const esMediador = EstadoApp.usuario && EstadoApp.usuario.rol === 'mediador';
  cont.innerHTML = lista.slice().reverse().map((s) => `
    <article class="item-tarjeta">
      <div class="item-cabecera">
        <strong>${s.nombre_usuario} (${s.tipo_solicitud})</strong>
        <span class="badge badge-amarillo">${s.estado}</span>
      </div>
      <p>${s.variedad} · <strong>${s.kilos_solicitados} kg</strong></p>
      ${esMediador && s.estado === 'pendiente' ? `
        <div class="fila-controles-usuario">
          <button type="button" class="btn-primario" onclick="gestionarSolicitud('${s.id_solicitud}', 'aprobada')">Aprobar</button>
          <button type="button" class="btn-peligro" onclick="gestionarSolicitud('${s.id_solicitud}', 'rechazada')">Rechazar</button>
        </div>
      ` : ''}
    </article>
  `).join('');
}

async function gestionarSolicitud(idSolicitud, nuevoEstado) {
  try {
    const res = await llamarBackendPOST({
      action: 'gestionarOfertaPedido',
      ...obtenerCredencialesActivas(),
      id_registro: idSolicitud,
      nuevo_estado: nuevoEstado
    });
    if (res.status === 'ok') {
      cargarDatosDePestana('solicitudes');
    } else {
      alert(res.mensaje || 'No se pudo actualizar la solicitud.');
    }
  } catch (err) {
    alert('Error al gestionar solicitud: ' + err.message);
  }
}

function configurarFormularioReclamo() {
  const form = document.getElementById('form-reclamo');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      action: 'registrarReclamo',
      ...obtenerCredencialesActivas(),
      datos: {
        motivo: document.getElementById('reclamo-motivo').value,
        severidad: document.getElementById('reclamo-severidad').value,
        id_orden_despacho: document.getElementById('reclamo-od').value.trim(),
        descripcion: document.getElementById('reclamo-descripcion').value.trim()
      }
    };

    try {
      const res = await llamarBackendPOST(payload);
      if (res.status === 'ok') {
        alert(`Reclamo registrado (${res.id_reclamo}).`);
        form.reset();
        cargarDatosDePestana('reclamos');
      } else {
        alert(res.mensaje || 'No se pudo registrar el reclamo.');
      }
    } catch (err) {
      alert('Error al registrar reclamo: ' + err.message);
    }
  });
}

function renderizarReclamos(lista) {
  const cont = document.getElementById('lista-reclamos');
  if (!cont) return;
  if (!Array.isArray(lista) || lista.length === 0) {
    cont.innerHTML = '<p>No hay quejas ni reclamos registrados.</p>';
    return;
  }

  cont.innerHTML = lista.slice().reverse().map((r) => `
    <article class="item-tarjeta">
      <div class="item-cabecera">
        <strong>${r.id_reclamo} · ${r.motivo}</strong>
        <span class="badge ${r.estado === 'abierta' ? 'badge-rojo' : 'badge-verde'}">${r.estado}</span>
      </div>
      <p>${r.descripcion}</p>
      <p><small>Por: ${r.nombre_usuario} · Severidad: ${r.severidad} ${r.id_orden_despacho ? '· OD: ' + r.id_orden_despacho : ''}</small></p>
    </article>
  `).join('');
}

function configurarFormularioIncidenteVehiculo() {
  const form = document.getElementById('form-incidente-vehiculo');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const [idVeh, aliasVeh] = (document.getElementById('inc-vehiculo').value || 'VEH-001|Camioneta').split('|');
    const sistema = document.getElementById('inc-sistema').value;

    const payload = {
      action: 'registrarIncidenteVehiculo',
      ...obtenerCredencialesActivas(),
      datos: {
        fecha_incidente: new Date().toISOString(),
        id_vehiculo: idVeh,
        alias_vehiculo: aliasVeh,
        tipo_incidente: document.getElementById('inc-tipo').value,
        sistema: sistema,
        km_actual: document.getElementById('inc-km').value,
        descripcion: document.getElementById('inc-descripcion').value.trim(),
        proximo_recordatorio_opcional: document.getElementById('inc-recordatorio-opcional').value
      }
    };

    try {
      const res = await llamarBackendPOST(payload);
      if (res.status === 'ok') {
        alert(`Incidente guardado (${res.id_incidente}) para ${aliasVeh}.`);
        form.reset();
        cargarDatosDePestana('vehiculos');
      } else {
        alert(res.mensaje || 'No se pudo guardar el incidente.');
      }
    } catch (err) {
      alert('Error al guardar incidente: ' + err.message);
    }
  });
}

function renderizarIncidentesVehiculos(lista) {
  const cont = document.getElementById('lista-incidentes');
  if (!cont) return;
  if (!Array.isArray(lista) || lista.length === 0) {
    cont.innerHTML = '<p>No hay incidentes de vehículos registrados.</p>';
    return;
  }

  cont.innerHTML = lista.slice().reverse().map((inc) => `
    <article class="item-tarjeta">
      <div class="item-cabecera">
        <strong>${inc.alias_vehiculo || inc.id_vehiculo} · ${inc.sistema}</strong>
        <span class="badge badge-amarillo">${inc.estado}</span>
      </div>
      <p>${inc.descripcion}</p>
      <p><small>Tipo: ${inc.tipo_incidente} ${inc.proximo_recordatorio_opcional ? '· Recordatorio: ' + inc.proximo_recordatorio_opcional : ''}</small></p>
    </article>
  `).join('');
}

/* ============================================================================
   CHAT PRIVADO 1 A 1
   ============================================================================ */

async function prepararSelectorChat() {
  const select = document.getElementById('chat-interlocutor');
  if (!select) return;

  try {
    const res = await llamarBackendGET({
      action: 'obtenerModulo',
      modulo: 'usuarios',
      ...obtenerCredencialesActivas()
    });
    if (res.status === 'ok' && Array.isArray(res.datos)) {
      const otros = res.datos.filter((u) => u.id_usuario !== EstadoApp.usuario.id_usuario);
      if (otros.length > 0) {
        select.innerHTML = otros
          .map((u) => `<option value="${u.id_usuario}">${u.nombre} (${u.rol})</option>`)
          .join('');
      }
    }
  } catch (e) {
    // Mantener opción por defecto
  }
}

function configurarChat() {
  const select = document.getElementById('chat-interlocutor');
  const form = document.getElementById('form-chat');

  if (select) {
    select.addEventListener('change', () => cargarMensajesChatActivos(false));
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('chat-texto');
      const destino = document.getElementById('chat-interlocutor').value;
      const texto = input.value.trim();
      if (!texto) return;

      try {
        const res = await llamarBackendPOST({
          action: 'enviarMensajeChat',
          ...obtenerCredencialesActivas(),
          id_destino: destino,
          mensaje: texto
        });
        if (res.status === 'ok') {
          input.value = '';
          cargarMensajesChatActivos(false);
        } else {
          alert(res.mensaje || 'No se pudo enviar el mensaje.');
        }
      } catch (err) {
        alert('Error en chat: ' + err.message);
      }
    });
  }
}

async function cargarMensajesChatActivos(silencioso = false) {
  const box = document.getElementById('chat-mensajes-box');
  const interlocutor = document.getElementById('chat-interlocutor')?.value;
  if (!box || !interlocutor) return;

  try {
    const res = await llamarBackendGET({
      action: 'obtenerChat',
      id_interlocutor: interlocutor,
      ...obtenerCredencialesActivas()
    });

    if (res.status === 'ok') {
      if (!Array.isArray(res.mensajes) || res.mensajes.length === 0) {
        box.innerHTML = '<p><small>Sin mensajes aún en esta conversación.</small></p>';
        return;
      }
      box.innerHTML = res.mensajes.map((m) => {
        const esMio = String(m.id_remitente) === String(EstadoApp.usuario.id_usuario);
        return `
          <div class="burbuja-chat ${esMio ? 'burbuja-propia' : 'burbuja-ajena'}">
            <p>${m.mensaje}</p>
            <small>${new Date(m.fecha_hora).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}</small>
          </div>
        `;
      }).join('');
      box.scrollTop = box.scrollHeight;
    } else if (!silencioso) {
      box.innerHTML = `<p class="badge badge-rojo">${res.mensaje}</p>`;
    }
  } catch (err) {
    if (!silencioso) console.error(err);
  }
}

/* ============================================================================
   PERSONAS, PIN DE 4 DÍGITOS Y BLOQUEOS GRANULARES
   ============================================================================ */

function configurarFormularioUsuario() {
  const form = document.getElementById('form-usuario');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pin = document.getElementById('usr-pin').value.trim();
    if (!/^\d{4}$/.test(pin)) {
      alert('El PIN asignado debe ser de exactamente 4 dígitos numéricos.');
      return;
    }

    const payload = {
      action: 'guardarUsuario',
      ...obtenerCredencialesActivas(),
      datos: {
        nombre: document.getElementById('usr-nombre').value.trim(),
        telefono: document.getElementById('usr-telefono').value.trim(),
        rol: document.getElementById('usr-rol').value,
        pin: pin,
        zona: document.getElementById('usr-zona').value.trim(),
        frecuencia_dias: Number(document.getElementById('usr-frecuencia').value) || 7
      }
    };

    try {
      const res = await llamarBackendPOST(payload);
      if (res.status === 'ok') {
        alert(`Usuario guardado (${res.id_usuario}) con su PIN de 4 dígitos.`);
        form.reset();
        cargarDatosDePestana('usuarios');
      } else {
        alert(res.mensaje || 'No se pudo guardar el usuario.');
      }
    } catch (err) {
      alert('Error al guardar usuario: ' + err.message);
    }
  });
}

function renderizarUsuariosYBloqueos(usuarios) {
  const cont = document.getElementById('lista-usuarios');
  if (!cont) return;
  if (!Array.isArray(usuarios) || usuarios.length === 0) {
    cont.innerHTML = '<p>No hay personas registradas.</p>';
    return;
  }

  cont.innerHTML = usuarios.map((u) => {
    const acc = u.acceso_activo === true || String(u.acceso_activo).toUpperCase() === 'TRUE';
    const ope = u.operaciones_activas === true || String(u.operaciones_activas).toUpperCase() === 'TRUE';
    const cht = u.chat_activo === true || String(u.chat_activo).toUpperCase() === 'TRUE';

    return `
      <article class="item-tarjeta">
        <div class="item-cabecera">
          <strong>${u.nombre} (${u.rol}) · Tel: ${u.telefono}</strong>
          <span class="badge badge-azul">${u.zona || 'Guárico'}</span>
        </div>
        <div class="fila-badges">
          <span class="badge ${acc ? 'badge-verde' : 'badge-rojo'}">Acceso: ${acc ? 'Activo' : 'Bloqueado'}</span>
          <span class="badge ${ope ? 'badge-verde' : 'badge-rojo'}">Operaciones: ${ope ? 'Activo' : 'Bloqueado'}</span>
          <span class="badge ${cht ? 'badge-verde' : 'badge-rojo'}">Chat: ${cht ? 'Activo' : 'Bloqueado'}</span>
        </div>
        <div class="fila-controles-usuario">
          <button type="button" class="btn-secundario" onclick="alternarBloqueo('${u.id_usuario}', 'acceso_activo', ${!acc})">
            ${acc ? 'Bloquear Acceso' : 'Activar Acceso'}
          </button>
          <button type="button" class="btn-secundario" onclick="alternarBloqueo('${u.id_usuario}', 'operaciones_activas', ${!ope})">
            ${ope ? 'Bloquear Pedidos/Op.' : 'Activar Pedidos/Op.'}
          </button>
          <button type="button" class="btn-secundario" onclick="alternarBloqueo('${u.id_usuario}', 'chat_activo', ${!cht})">
            ${cht ? 'Bloquear Chat' : 'Activar Chat'}
          </button>
        </div>
      </article>
    `;
  }).join('');
}

async function alternarBloqueo(targetId, campo, nuevoValorBool) {
  try {
    const res = await llamarBackendPOST({
      action: 'cambiarEstadoBloqueo',
      ...obtenerCredencialesActivas(),
      target_id: targetId,
      bloqueos: { [campo]: nuevoValorBool }
    });
    if (res.status === 'ok') {
      cargarDatosDePestana('usuarios');
    } else {
      alert(res.mensaje || 'No se pudo cambiar el bloqueo.');
    }
  } catch (err) {
    alert('Error al cambiar bloqueo: ' + err.message);
  }
}
