/**
 * ============================================================================
 * SISTEMA DE GESTIÓN PARA MEDIADOR DE QUESO ARTESANAL (GUÁRICO)
 * ARCHIVO 6: analitica-ia.js (Dashboard, Inventario, Top 5 USD y Bloque IA)
 * ============================================================================
 */

function renderizarDashboard(datos) {
  if (!datos) return;

  const kpiKilos = document.getElementById('kpi-kilos');
  const kpiVentas = document.getElementById('kpi-ventas');
  const kpiUtilidad = document.getElementById('kpi-utilidad');
  const kpiCuentas = document.getElementById('kpi-cuentas');

  if (kpiKilos) {
    kpiKilos.textContent = `${Number(datos.kilos_disponibles_total || 0).toFixed(2)} kg`;
  }
  if (kpiVentas) {
    kpiVentas.textContent = formatearUSD(datos.total_ventas_usd || 0);
  }
  if (kpiUtilidad) {
    kpiUtilidad.textContent = formatearUSD(datos.utilidad_neta_estimada_usd || 0);
  }
  if (kpiCuentas) {
    const cobrar = formatearUSD(datos.cuentas_por_cobrar_usd || 0);
    const pagar = formatearUSD(datos.cuentas_por_pagar_usd || 0);
    kpiCuentas.textContent = `${cobrar} / ${pagar}`;
  }

  renderizarInventarioVariedades(datos.inventario_por_variedad || []);
  renderizarAlertasRapidasPanel(datos);
}

function renderizarInventarioVariedades(listaVariedades) {
  const cont = document.getElementById('lista-inventario-variedades');
  if (!cont) return;

  if (!Array.isArray(listaVariedades) || listaVariedades.length === 0) {
    cont.innerHTML = '<p>Aún no hay movimientos de inventario registrados.</p>';
    return;
  }

  cont.innerHTML = listaVariedades.map((item) => {
    const disp = Number(item.disponible_kg || 0);
    const badgeClase = disp > 20 ? 'badge-verde' : disp > 0 ? 'badge-amarillo' : 'badge-rojo';

    return `
      <article class="item-tarjeta">
        <div class="item-cabecera">
          <strong>${item.variedad}</strong>
          <span class="badge ${badgeClase}">Disponible: ${disp.toFixed(2)} kg</span>
        </div>
        <p>
          <small>
            Comprados: <strong>${Number(item.comprados_kg || 0).toFixed(2)} kg</strong> ·
            Vendidos: <strong>${Number(item.vendidos_kg || 0).toFixed(2)} kg</strong> ·
            Mermas: <strong>${Number(item.merma_kg || 0).toFixed(2)} kg</strong>
          </small>
        </p>
      </article>
    `;
  }).join('');
}

function renderizarAlertasRapidasPanel(datos) {
  const cont = document.getElementById('resumen-alertas-panel');
  if (!cont) return;

  const reclamos = Number(datos.reclamos_abiertos || 0);
  const solicitudes = Number(datos.solicitudes_pendientes || 0);
  const gastosUsd = formatearUSD(datos.total_gastos_usd || 0);
  const comprasUsd = formatearUSD(datos.total_compras_usd || 0);

  cont.innerHTML = `
    <span class="badge badge-azul">Compras Totales: ${comprasUsd}</span>
    <span class="badge badge-amarillo">Gastos Totales: ${gastosUsd}</span>
    <span class="badge ${solicitudes > 0 ? 'badge-amarillo' : 'badge-verde'}">
      Ofertas/Pedidos Pendientes: ${solicitudes}
    </span>
    <span class="badge ${reclamos > 0 ? 'badge-rojo' : 'badge-verde'}">
      Reclamos Abiertos: ${reclamos}
    </span>
  `;
}

function renderizarContabilidadYTop5(datos) {
  if (!datos || !datos.top5_mensual) return;

  const contCompradores = document.getElementById('top5-compradores');
  const contProductores = document.getElementById('top5-productores');

  const topComp = datos.top5_mensual.mejores_compradores || [];
  const topProd = datos.top5_mensual.mejores_productores || [];

  if (contCompradores) {
    contCompradores.innerHTML = topComp.length === 0
      ? '<p>Sin ventas registradas en el mes actual.</p>'
      : topComp.map((c, idx) => `
          <article class="item-tarjeta">
            <div class="item-cabecera">
              <strong>#${idx + 1} · ${c.nombre}</strong>
              <span class="badge badge-verde">${formatearUSD(c.ganancia_neta_usd)}</span>
            </div>
            <p><small>Volumen acumulado del mes: <strong>${Number(c.kilos || 0).toFixed(2)} kg</strong></small></p>
          </article>
        `).join('');
  }

  if (contProductores) {
    contProductores.innerHTML = topProd.length === 0
      ? '<p>Sin compras registradas en el mes actual.</p>'
      : topProd.map((p, idx) => `
          <article class="item-tarjeta">
            <div class="item-cabecera">
              <strong>#${idx + 1} · ${p.nombre}</strong>
              <span class="badge badge-amarillo">${formatearUSD(p.ganancia_neta_usd)}</span>
            </div>
            <p><small>Volumen aportado en el mes: <strong>${Number(p.kilos || 0).toFixed(2)} kg</strong></small></p>
          </article>
        `).join('');
  }
}

function renderizarBloqueIA(idContenedor, iaObj) {
  const contenedor = document.getElementById(idContenedor);
  if (!contenedor) return;

  const resumenEl = contenedor.querySelector('.ia-resumen');
  const recEl = contenedor.querySelector('.ia-recomendacion');

  if (!iaObj) {
    if (resumenEl) resumenEl.textContent = 'Indicadores operativos listos para revisión.';
    if (recEl) recEl.textContent = 'Verifica que cada operación tenga su moneda y tasa del día confirmadas.';
    return;
  }

  if (resumenEl) {
    resumenEl.textContent = iaObj.resumen || '';
  }
  if (recEl) {
    recEl.textContent = 'Recomendación: ' + (iaObj.recomendacion || '');
  }
}
