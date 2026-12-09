/**
 * ============================================================================
 * ESTADISTICAS.JS — PODIO TOP 3 DE INCENTIVOS, GRÁFICOS CHART.JS Y AGENTE IA
 * Stack 100% Gratuito: Chart.js + Lógica Local / Backend Apps Script
 * ============================================================================
 */
'use strict';

const EstadisticasState = {
  chartMetodosPago: null,
  chartRubrosFlujo: null
};

// ============================================================================
// 1. PODIO TOP 3 DE INCENTIVOS (VOLUMEN, PUNTUALIDAD DE PAGO Y SIN RECLAMOS)
// ============================================================================
function calcularPodioTop3Clientes() {
  const reclamosAbiertosPorCliente = new Set(
    AppState.reclamos
      .filter((r) => r.estado !== 'resuelto' && r.referenciaId)
      .map((r) => r.referenciaId)
  );

  const puntajes = AppState.clientes.map((cli) => {
    const ventasCliente = AppState.ventas.filter((v) => v.clienteId === cli.id);
    const volumenUsd = redondear2(ventasCliente.reduce((s, v) => s + redondear2(v.totalUsd || 0), 0));
    const totalFacturadoUsd = volumenUsd;
    const saldoPendiente = redondear2(cli.saldoPendienteUsd || 0);
    const ratioCobro = totalFacturadoUsd > 0
      ? Math.max(0, Math.min(1, (totalFacturadoUsd - saldoPendiente) / totalFacturadoUsd))
      : 0;

    const tieneReclamoAbierto = reclamosAbiertosPorCliente.has(cli.id) ||
      ventasCliente.some((v) => reclamosAbiertosPorCliente.has(v.id));

    // Puntaje compuesto: 65% volumen en USD + 35% puntualidad de pago, penalizado si tiene reclamo abierto
    let puntaje = redondear2((volumenUsd * 0.65) + (ratioCobro * 100 * 0.35));
    if (tieneReclamoAbierto) {
      puntaje = redondear2(puntaje * 0.5);
    }

    return {
      clienteId: cli.id,
      nombre: cli.nombre,
      zona: cli.zona || 'Sin zona',
      volumenUsd,
      saldoPendiente,
      tieneReclamoAbierto,
      puntaje
    };
  });

  return puntajes
    .filter((p) => p.volumenUsd > 0 || p.puntaje > 0)
    .sort((a, b) => b.puntaje - a.puntaje)
    .slice(0, 3);
}

function renderizarPodioTop3UI() {
  const cont = document.getElementById('podio-top-3');
  if (!cont) return;

  if (!tienePermisoPlan('podioTop3')) {
    cont.innerHTML = '<p class="estado-vacio">El Podio Top 3 de incentivos está disponible en Plan Plus y Creador.</p>';
    return;
  }

  const top3 = calcularPodioTop3Clientes();
  if (!top3.length) {
    cont.innerHTML = '<p class="estado-vacio">Aún no hay suficiente movimiento de clientes para conformar el Top 3.</p>';
    return;
  }

  const premios = [
    AppState.perfilComercial.top3Incentivos.premio1 || '1er Lugar',
    AppState.perfilComercial.top3Incentivos.premio2 || '2do Lugar',
    AppState.perfilComercial.top3Incentivos.premio3 || '3er Lugar'
  ];

  cont.innerHTML = top3.map((item, idx) => `
    <div class="podio-puesto puesto-${idx + 1}">
      <div class="podio-rango">#${idx + 1}</div>
      <div class="podio-info">
        <strong>${escapeHtml(item.nombre)}</strong>
        <div class="podio-metricas">
          <span>Volumen: <strong>${formatearUsd(item.volumenUsd)}</strong></span>
          <span>Saldo: <strong>${formatearUsd(item.saldoPendiente)}</strong></span>
          <span>${item.tieneReclamoAbierto ? 'Con reclamo activo' : 'Al día sin reclamos'}</span>
        </div>
        <div class="podio-premio">Incentivo: ${escapeHtml(premios[idx])}</div>
      </div>
      <div class="podio-pts">${item.puntaje} pts</div>
    </div>
  `).join('');
}

// ============================================================================
// 2. GRÁFICOS CON CHART.JS (MÉTODOS DE PAGO Y FLUJO POR RUBRO)
// ============================================================================
function renderizarGraficosEstadisticas() {
  if (typeof Chart === 'undefined') return;

  renderizarGraficoMetodosPago();
  renderizarGraficoRubros();
}

function renderizarGraficoMetodosPago() {
  const canvas = document.getElementById('grafico-metodos-pago');
  if (!canvas) return;

  const acumulados = APP_CONFIG.METODOS_PAGO.map((m) => {
    const suma = AppState.pagosMovimientos
      .filter((p) => p.metodoId === m.id)
      .reduce((acc, p) => acc + redondear2(p.equivalenteUsd || 0), 0);
    return { etiqueta: m.etiqueta, totalUsd: redondear2(suma) };
  });

  if (EstadisticasState.chartMetodosPago) {
    EstadisticasState.chartMetodosPago.destroy();
  }

  EstadisticasState.chartMetodosPago = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels: acumulados.map((x) => x.etiqueta),
      datasets: [{
        label: 'Movimiento en USD ($)',
        data: acumulados.map((x) => x.totalUsd),
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } }
    }
  });
}

function renderizarGraficoRubros() {
  const canvas = document.getElementById('grafico-rubros-flujo');
  if (!canvas) return;

  const resumen = calcularResumenDepositoPorRubro();

  if (EstadisticasState.chartRubrosFlujo) {
    EstadisticasState.chartRubrosFlujo.destroy();
  }

  EstadisticasState.chartRubrosFlujo = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels: resumen.map((r) => r.nombreRubro),
      datasets: [
        { label: 'Entradas', data: resumen.map((r) => r.entradas), borderWidth: 1 },
        { label: 'Despachos', data: resumen.map((r) => r.salidas), borderWidth: 1 },
        { label: 'Merma real', data: resumen.map((r) => r.mermaReal), borderWidth: 1 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false
    }
  });
}

// ============================================================================
// 3. CIERRE DE JORNADA EN PANTALLA
// ============================================================================
function renderizarCierreJornadaUI(fechaIso = fechaHoyISO()) {
  const cont = document.getElementById('resumen-cierre-jornada');
  if (!cont) return;

  const r = generarResumenCierreJornada(fechaIso);
  const filasMetodo = Object.values(r.porMetodoUsd)
    .filter((m) => m.cobradoUsd > 0 || m.pagadoUsd > 0)
    .map((m) => `
      <div class="fila-cierre-metodo">
        <span>${escapeHtml(m.etiqueta)}</span>
        <span>Cobrado: <strong>${formatearUsd(m.cobradoUsd)}</strong></span>
        <span>Pagado: <strong>${formatearUsd(m.pagadoUsd)}</strong></span>
      </div>
    `).join('');

  cont.innerHTML = `
    <div class="cierre-grid">
      <div>Ventas (${r.cantidadVentas}): <strong>${formatearUsd(r.totalVentasUsd)}</strong></div>
      <div>Compras (${r.cantidadCompras}): <strong>${formatearUsd(r.totalComprasUsd)}</strong></div>
      <div>Gastos: <strong>${formatearUsd(r.totalGastosUsd)}</strong></div>
      <div>Flujo neto caja: <strong>${formatearUsd(r.flujoNetoCajaUsd)}</strong></div>
    </div>
    <div class="cierre-metodos">${filasMetodo || '<p class="estado-vacio">Sin movimientos de caja en la fecha.</p>'}</div>
  `;
}

// ============================================================================
// 4. AGENTE IA COMERCIAL (CONSULTAS DE RUBROS, ORIGEN, PROCESOS Y TIEMPOS)
// ============================================================================
async function consultarAgenteIAComercial(preguntaUsuario) {
  const pregunta = String(preguntaUsuario || '').trim();
  if (!pregunta) return null;

  const contResp = document.getElementById('respuesta-agente-ia');
  if (contResp) {
    contResp.textContent = 'Consultando información comercial...';
  }

  // Si el backend tiene configurado Agente IA (Plan Plus / Creador) y hay conexión, consulta servidor
  if (tienePermisoPlan('agenteIA') && navigator.onLine && APP_CONFIG.API_URL) {
    const res = await apiCall('consultarAgenteIA', {
      pregunta,
      contextoComercial: {
        comercio: AppState.perfilComercial.nombreComercio,
        origenProductos: AppState.perfilComercial.origenProductos,
        procesoDespacho: AppState.perfilComercial.procesoDespacho,
        tiemposEntrega: AppState.perfilComercial.tiemposEntrega,
        politicaPagos: AppState.perfilComercial.politicaPagos,
        rubrosActivos: AppState.catalogoRubros.filter((r) => r.activo)
      }
    }, { encolarSiFalla: false, silenciarError: true });

    if (res && res.ok && res.respuesta) {
      if (contResp) contResp.textContent = res.respuesta;
      return res.respuesta;
    }
  }

  // Respaldo 100% gratuito y determinístico basado en los datos reales del catálogo y perfil
  const respuestaLocal = construirRespuestaAgenteLocal(pregunta);
  if (contResp) contResp.textContent = respuestaLocal;
  return respuestaLocal;
}

function construirRespuestaAgenteLocal(pregunta) {
  const p = pregunta.toLowerCase();
  const activos = AppState.catalogoRubros.filter((r) => r.activo);

  if (p.includes('origen') || p.includes('procedencia') || p.includes('de donde') || p.includes('finca')) {
    const origenesRubros = activos.filter((r) => r.origen).map((r) => `${r.nombre}: ${r.origen}`).join(' | ');
    return AppState.perfilComercial.origenProductos || origenesRubros ||
      'El origen de cada lote se indica directamente en el catálogo de rubros disponibles.';
  }

  if (p.includes('tiempo') || p.includes('tarda') || p.includes('demora') || p.includes('entrega')) {
    return AppState.perfilComercial.tiemposEntrega ||
      'Los tiempos de entrega dependen de la ruta programada y tu zona; puedes enviar tu pedido por el carrito para coordinar.';
  }

  if (p.includes('proceso') || p.includes('despacho') || p.includes('como envian') || p.includes('como trabajan')) {
    return AppState.perfilComercial.procesoDespacho ||
      'Recibimos el pedido, preparamos y pesamos/verificamos el lote y coordinamos el despacho en ruta.';
  }

  if (p.includes('pago') || p.includes('binance') || p.includes('pago movil') || p.includes('efectivo') || p.includes('tasa')) {
    return AppState.perfilComercial.politicaPagos ||
      'Se coordinan pagos por Pago Móvil, Binance, efectivo o transferencia según lo acordado en la negociación.';
  }

  if (!activos.length) {
    return 'Aún no hay rubros activos publicados en el catálogo.';
  }

  const listado = activos
    .map((r) => `${r.nombre} (${r.unidadVenta}, ref. ${formatearUsd(r.precioRefUsd)})`)
    .join(', ');
  return `Rubros disponibles en ${AppState.perfilComercial.nombreComercio}: ${listado}.`;
}

function refrescarEstadisticasYReportes() {
  renderizarPodioTop3UI();
  renderizarGraficosEstadisticas();
  renderizarCierreJornadaUI();
}

document.addEventListener('DOMContentLoaded', refrescarEstadisticasYReportes);
document.addEventListener('app:datos-actualizados', refrescarEstadisticasYReportes);
document.addEventListener('app:tab-cambiado', (ev) => {
  if (ev.detail && ev.detail.tab === 'estadisticas') {
    setTimeout(refrescarEstadisticasYReportes, 60);
  }
});
